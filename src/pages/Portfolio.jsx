import { BriefcaseBusiness, CircleDollarSign, TrendingUp, Wallet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import client from "../api/client";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";

function formatCurrency(value) {
  const amount = Number(value || 0);
  return `₹ ${amount.toFixed(2)}`;
}

function getTradesPayload(payload) {
  return payload?.data?.trades || payload?.trades || [];
}

function getPolylinePoints(data, width, height, padding) {
  if (!data.length) return "";

  const values = data.map((item) => Number(item.pnl || 0));
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 0);
  const range = max - min || 1;
  const stepX = data.length > 1 ? (width - padding * 2) / (data.length - 1) : 0;

  return data
    .map((item, index) => {
      const x = padding + index * stepX;
      const y = height - padding - ((Number(item.pnl || 0) - min) / range) * (height - padding * 2);
      return `${x},${y}`;
    })
    .join(" ");
}

function Portfolio() {
  const { user } = useAuth();
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadPortfolio = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await client.get("/my-trades", {
          params: { page: 1, status: "open" },
        });
        if (!mounted) return;
        setTrades(getTradesPayload(response.data));
      } catch (err) {
        if (!mounted) return;
        setError(err?.response?.data?.message || err?.message || "Failed to load portfolio.");
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadPortfolio();

    return () => {
      mounted = false;
    };
  }, []);

  const portfolioStats = useMemo(() => {
    const invested = trades.reduce((sum, trade) => sum + Number(trade.total_cost || 0), 0);
    const pnl = trades.reduce((sum, trade) => sum + Number(trade.pnl || 0), 0);
    const quantity = trades.reduce((sum, trade) => sum + Number(trade.quantity || 0), 0);
    const openPositions = trades.filter((trade) => trade.status === "open").length;

    return {
      invested,
      pnl,
      quantity,
      openPositions,
    };
  }, [trades]);

  const filteredTrades = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return trades;

    return trades.filter((trade) => {
      const question = trade?.market?.question || "";
      const category = trade?.market?.category || "";
      const side = trade?.side || "";
      return [question, category, side].some((value) => value.toLowerCase().includes(term));
    });
  }, [trades, search]);

  const chartData = useMemo(() => {
    return filteredTrades.slice(0, 8).map((trade, index) => ({
      label: `T${index + 1}`,
      pnl: Number(trade.pnl || 0),
    }));
  }, [filteredTrades]);

  const chartPoints = useMemo(() => {
    return getPolylinePoints(chartData, 640, 220, 22);
  }, [chartData]);

  return (
    <Layout searchValue={search} onSearchChange={setSearch}>
      <div className="space-y-6">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-3xl border border-white/10 bg-surface p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-primary/15 p-3 text-primary">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-foreground-muted">Wallet balance</p>
                <h2 className="mt-1 text-2xl font-semibold text-foreground">
                  {formatCurrency(user?.walletBalance || 0)}
                </h2>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-surface p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-sky-500/15 p-3 text-sky-300">
                <CircleDollarSign className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-foreground-muted">Capital deployed</p>
                <h2 className="mt-1 text-2xl font-semibold text-foreground">
                  {formatCurrency(portfolioStats.invested)}
                </h2>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-surface p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-300">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-foreground-muted">Running P&amp;L</p>
                <h2
                  className={`mt-1 text-2xl font-semibold ${
                    portfolioStats.pnl >= 0 ? "text-emerald-300" : "text-red-300"
                  }`}
                >
                  {formatCurrency(portfolioStats.pnl)}
                </h2>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-surface p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-violet-500/15 p-3 text-violet-300">
                <BriefcaseBusiness className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-foreground-muted">Open positions</p>
                <h2 className="mt-1 text-2xl font-semibold text-foreground">
                  {portfolioStats.openPositions}
                </h2>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-3xl border border-white/10 bg-surface p-5">
            <div className="mb-5">
              <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Performance curve</h1>
              <p className="mt-1 text-sm text-foreground-muted">
                Open-position P&amp;L trend from your most recent trades.
              </p>
            </div>

            <div className="rounded-3xl border border-white/10 bg-background-elevated p-4">
              <svg viewBox="0 0 640 220" className="h-[220px] w-full">
                <defs>
                  <linearGradient id="portfolio-line" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#22c55e" />
                  </linearGradient>
                </defs>

                <line x1="22" y1="190" x2="618" y2="190" stroke="rgba(148,163,184,0.18)" strokeWidth="1" />
                <line x1="22" y1="110" x2="618" y2="110" stroke="rgba(148,163,184,0.12)" strokeWidth="1" strokeDasharray="4 6" />
                <line x1="22" y1="30" x2="618" y2="30" stroke="rgba(148,163,184,0.08)" strokeWidth="1" strokeDasharray="4 6" />

                {chartPoints ? (
                  <>
                    <polyline
                      fill="none"
                      stroke="url(#portfolio-line)"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={chartPoints}
                    />
                    {chartData.map((item, index) => {
                      const values = chartData.map((entry) => Number(entry.pnl || 0));
                      const min = Math.min(...values, 0);
                      const max = Math.max(...values, 0);
                      const range = max - min || 1;
                      const stepX = chartData.length > 1 ? (640 - 44) / (chartData.length - 1) : 0;
                      const x = 22 + index * stepX;
                      const y = 220 - 22 - ((Number(item.pnl || 0) - min) / range) * (220 - 44);

                      return (
                        <g key={item.label}>
                          <circle cx={x} cy={y} r="4.5" fill="#38bdf8" />
                          <text x={x} y="210" textAnchor="middle" fill="#94a3b8" fontSize="11">
                            {item.label}
                          </text>
                        </g>
                      );
                    })}
                  </>
                ) : (
                  <text x="320" y="110" textAnchor="middle" fill="#94a3b8" fontSize="14">
                    No chart data available
                  </text>
                )}
              </svg>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-surface p-5">
            <div className="mb-5">
              <h2 className="text-xl font-semibold text-foreground">Position summary</h2>
              <p className="mt-1 text-sm text-foreground-muted">
                Snapshot of your active book and current exposure.
              </p>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-background-elevated p-4">
                <p className="text-sm text-foreground-muted">Total contracts</p>
                <p className="mt-2 text-2xl font-semibold text-foreground">
                  {portfolioStats.quantity.toFixed(2)}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-background-elevated p-4">
                <p className="text-sm text-foreground-muted">Avg cost per position</p>
                <p className="mt-2 text-2xl font-semibold text-foreground">
                  {formatCurrency(
                    portfolioStats.openPositions
                      ? portfolioStats.invested / portfolioStats.openPositions
                      : 0
                  )}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-background-elevated p-4">
                <p className="text-sm text-foreground-muted">Best open side</p>
                <p className="mt-2 text-2xl font-semibold text-foreground">
                  {filteredTrades[0]?.side?.toUpperCase() || "—"}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-surface p-5">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-foreground">Open positions</h2>
            <p className="mt-1 text-sm text-foreground-muted">
              Active trades currently influencing your portfolio.
            </p>
          </div>

          {loading ? (
            <div className="grid gap-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="h-20 animate-pulse rounded-2xl bg-background-elevated" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          ) : filteredTrades.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-background-elevated p-8 text-center text-sm text-foreground-muted">
              No open positions found.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTrades.map((trade) => (
                <div
                  key={trade.id}
                  className="grid gap-4 rounded-2xl border border-white/10 bg-background-elevated p-4 md:grid-cols-[1.6fr_repeat(4,minmax(0,1fr))]"
                >
                  <div className="min-w-0">
                    <p className="text-xs uppercase tracking-[0.16em] text-foreground-muted">
                      {trade?.market?.category || "Market"}
                    </p>
                    <h3 className="mt-2 truncate text-sm font-semibold text-foreground sm:text-base">
                      {trade?.market?.question || "Untitled market"}
                    </h3>
                  </div>

                  <div>
                    <p className="text-xs text-foreground-muted">Side</p>
                    <p
                      className={`mt-2 text-sm font-semibold ${
                        trade.side === "yes" ? "text-emerald-300" : "text-red-300"
                      }`}
                    >
                      {(trade.side || "—").toUpperCase()}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-foreground-muted">Quantity</p>
                    <p className="mt-2 text-sm font-semibold text-foreground">
                      {Number(trade.quantity || 0).toFixed(2)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-foreground-muted">Total cost</p>
                    <p className="mt-2 text-sm font-semibold text-foreground">
                      {formatCurrency(trade.total_cost)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-foreground-muted">P&amp;L</p>
                    <p
                      className={`mt-2 text-sm font-semibold ${
                        Number(trade.pnl || 0) >= 0 ? "text-emerald-300" : "text-red-300"
                      }`}
                    >
                      {formatCurrency(trade.pnl)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}

export default Portfolio;
