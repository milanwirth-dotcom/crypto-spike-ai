import asyncio
import os
import time
from typing import Any

import ccxt.async_support as ccxt
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Crypto Spike AI API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

EXCHANGES = ("binance", "bybit", "okx")
CACHE_SECONDS = int(os.getenv("CACHE_SECONDS", "15"))
_cache: dict[str, Any] = {"at": 0.0, "data": None}


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "crypto-spike-ai-api"}


async def fetch_exchange(exchange_id: str, limit: int):
    exchange_class = getattr(ccxt, exchange_id)
    exchange = exchange_class({"enableRateLimit": True, "timeout": 15000})
    try:
        markets = await exchange.load_markets()
        tickers = await exchange.fetch_tickers()
        rows = []
        for symbol, ticker in tickers.items():
            market = markets.get(symbol, {})
            if not market or not market.get("active", True):
                continue
            if market.get("spot") is not True or not symbol.endswith("/USDT"):
                continue
            quote_volume = ticker.get("quoteVolume") or 0
            last = ticker.get("last")
            if last is None:
                continue
            rows.append({
                "exchange": exchange_id,
                "symbol": symbol,
                "price": last,
                "change_24h_pct": ticker.get("percentage"),
                "quote_volume_24h": quote_volume,
            })
        rows.sort(key=lambda x: x["quote_volume_24h"] or 0, reverse=True)
        return rows[:limit]
    except Exception as exc:
        return [{"exchange": exchange_id, "error": str(exc)}]
    finally:
        await exchange.close()


@app.get("/api/markets")
async def markets(limit: int = Query(default=100, ge=1, le=250)):
    now = time.time()
    if _cache["data"] is not None and now - _cache["at"] < CACHE_SECONDS:
        return {"updated_at": _cache["at"], "markets": _cache["data"]}
    results = await asyncio.gather(*(fetch_exchange(ex, limit) for ex in EXCHANGES))
    data = [item for group in results for item in group]
    _cache.update({"at": now, "data": data})
    return {"updated_at": now, "markets": data}
