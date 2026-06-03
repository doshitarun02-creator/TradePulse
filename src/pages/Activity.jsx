import { ChevronLeft, ChevronRight, Filter, History } from "lucide-react";
import { useEffect, useState } from "react";

import client from "../api/client";
import Layout from "../components/Layout";

const STATUS_OPTIONS = [
  { label: "All", value: "" },
  { label: "Open", value: "open" },
  { label: "Settled", value: "settled" },
  { label: "Cancelled", value: "cancelled" },
];

function formatCurrency(value) {
  return `₹ ${Number(value || 0).toFixed(2)}`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function Activity() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trades, setTrades] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0,
    page_size: 10,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTrades = async (page = 1, nextStatus = status) => {
    setLoading(true);
    setError("");

    try {
      const response = await client.get("/my-trades", {
        params: {
          page,
          ...(nextStatus ? { status: nextStatus } : {}),
        },
      });

      const root = response?.data?.data ?? response?.data ?? {};
      setTrades(root.trades || []);
      setPagination(
        root.pagination || {
          page,
          pages: 1,
          total: root.trades?.length || 0,
          page_size: 10,
        }
      );
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to fetch activity.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrades(1, status);
  }, [status]);

  const filteredTrades = trades.filter((trade) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;

    const values = [
      trade?.market?.question,
      trade?.market?.category,
      trade?.side,
      trade?.status,
    ];

    return values.some((value) => String(value || "").toLowerCase().includes(term));
  });

  return (
    <Layout searchValue={search} onSearchChange={setSearch}>
      <div className="space-y-6">
        <section className="rounded-3xl border border-white/10 bg-surface p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-foreground">Activity</h1>
              <p className="mt-2 text-sm text-foreground-muted">
                Full trade history with status filters and page-wise browsing.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-background-elevated px-3 py-2 text-sm text-foreground-muted">
                <Filter className="h-4 w-4" />
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  className="bg-transparent text-sm text-foreground outline-none"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value || "all"} value={option.value} className="bg-slate-900">
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-2xl border border-white/10 bg-background-elevated px-4 py-2 text-sm text-foreground-muted">
                {pagination.total} trades
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-surface p-5">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-20 animate-pulse rounded-2xl bg-background-elevated" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          ) : filteredTrades.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-background-elevated px-6 py-16 text-center">
              <History className="h-10 w-10 text-foreground-muted" />
              <h2 className="mt-4 text-lg font-semibold text-foreground">No activity found</h2>
              <p className="mt-2 max-w-md text-sm text-foreground-muted">
                Change your filter or place a trade to start building activity history.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTrades.map((trade) => (
                <div
                  key={trade.id}
                  className="grid gap-4 rounded-2xl border border-white/10 bg-background-elevated p-4 md:grid-cols-[1.5fr_repeat(5,minmax(0,1fr))]"
                >
                  <div className="min-w-0">
                    <p className="text-xs uppercase tracking-[0.16em] text-foreground-muted">
                      {trade?.market?.category || "Market"}
                    </p>
                    <h2 className="mt-2 truncate text-sm font-semibold text-foreground sm:text-base">
                      {trade?.market?.question || "Untitled market"}
                    </h2>
                    <p className="mt-2 text-xs text-foreground-muted">
                      {formatDate(trade.created_at)}
                    </p>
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
                    <p className="text-xs text-foreground-muted">Price</p>
                    <p className="mt-2 text-sm font-semibold text-foreground">
                      {formatCurrency(trade.price_per_share)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-foreground-muted">Cost</p>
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

                  <div>
                    <p className="text-xs text-foreground-muted">Status</p>
                    <p className="mt-2 text-sm font-semibold capitalize text-foreground">
                      {trade.status || "—"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/5 pt-5">
            <button
              type="button"
              onClick={() => loadTrades(Math.max(1, pagination.page - 1))}
              disabled={pagination.page <= 1 || loading}
              className="inline-flex h-11 items-center gap-2 rounded-2xl border border-white/10 bg-background-elevated px-4 text-sm text-foreground transition hover:border-primary/30 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>

            <div className="text-sm text-foreground-muted">
              Page {pagination.page} of {pagination.pages || 1}
            </div>

            <button
              type="button"
              onClick={() => loadTrades(Math.min(pagination.pages || 1, pagination.page + 1))}
              disabled={pagination.page >= (pagination.pages || 1) || loading}
              className="inline-flex h-11 items-center gap-2 rounded-2xl border border-white/10 bg-background-elevated px-4 text-sm text-foreground transition hover:border-primary/30 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    </Layout>
  );
}

export default Activity;
