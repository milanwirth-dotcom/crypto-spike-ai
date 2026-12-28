"use client";

import { useEffect, useState } from "react";

type Market = {
  exchange: string; symbol: string; price?: number;
  change_24h_pct?: number | null; quote_volume_24h?: number;
  error?: string;
};

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function Home() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [status, setStatus] = useState("Verbinden…");
  const [updated, setUpdated] = useState("");

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const response = await fetch(`${API}/api/markets?limit=100`, { cache: "no-store" });
        if (!response.ok) throw new Error(`API-fout ${response.status}`);
        const data = await response.json();
        if (!alive) return;
        setMarkets(data.markets || []);
        setUpdated(new Date(data.updated_at * 1000).toLocaleTimeString("nl-NL"));
        setStatus("Verbonden");
      } catch {
        if (alive) setStatus("API nog niet verbonden");
      }
    };
    load();
    const timer = setInterval(load, 20000);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  return <main>
    <header>
      <div><h1>Crypto Spike AI</h1><div className="muted">Marktscanner · Binance / Bybit / OKX</div></div>
      <strong>{status}</strong>
    </header>
    <section className="panel">
      <h2>Live marktdata</h2>
      <p className="muted">Laatste update: {updated || "—"} · Vernieuwing elke 20 seconden</p>
      <p className="muted">Dit is marktmonitoring, nog geen gevalideerde AI-voorspelling of handelsadvies.</p>
      {markets.length === 0 ? <p>Wachten op marktdata… Controleer of de API draait.</p> :
      <div style={{overflowX:"auto"}}><table>
        <thead><tr><th>Exchange</th><th>Paar</th><th>Prijs</th><th>24u %</th><th className="hide-mobile">Volume USDT</th></tr></thead>
        <tbody>{markets.map((m, i) => <tr key={`${m.exchange}-${m.symbol}-${i}`}>
          <td>{m.exchange.toUpperCase()}</td><td>{m.symbol}</td>
          <td>{m.price == null ? "—" : Number(m.price).toPrecision(8)}</td>
          <td>{m.change_24h_pct == null ? "—" : `${m.change_24h_pct.toFixed(2)}%`}</td>
          <td className="hide-mobile">{m.quote_volume_24h == null ? "—" : Math.round(m.quote_volume_24h).toLocaleString("nl-NL")}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </main>;
}
