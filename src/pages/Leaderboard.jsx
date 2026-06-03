import { Crown, Medal, Trophy, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import client from "../api/client";
import Layout from "../components/Layout";

function extractLeaderboard(payload) {
  const root = payload?.data ?? payload ?? {};
  return root.leaderboard || root.users || [];
}

function buildFallbackRows(statsPayload) {
  const stats = statsPayload?.data?.stats || statsPayload?.stats || {};
  return [
    {
      id: "platform-volume",
      rank: 1,
      name: "Platform Volume",
      metric: Number(stats?.trades?.total_volume || 0),
      secondary: `${stats?.trades?.total || 0} total trades`,
    },
    {
      id: "wallet-balance",
      rank: 2,
      name: "Total Wallet Balance",
      metric: Number(stats?.wallets?.total_balance || 0),
      secondary: `${stats?.users?.total || 0} traders`,
    },
    {
      id: "settled-markets",
      rank: 3,
      name: "Settled Markets",
      metric: Number(stats?.markets?.settled || 0),
      secondary: `${stats?.markets?.open || 0} open markets`,
    },
  ];
}

function formatValue(value) {
  return `₹ ${Number(value || 0).toFixed(2)}`;
}

function Leaderboard() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadLeaderboard = async () => {
      setLoading(true);
      setError("");

      try {
        const leaderboardResponse = await client.get("/leaderboard");
        if (!mounted) return;

        const extracted = extractLeaderboard(leaderboardResponse.data).map((item, index) => ({
          id: item.id || item.email || `leader-${index + 1}`,
          rank: Number(item.rank || index + 1),
          name: item.name || item.email || `Trader ${index + 1}`,
          metric: Number(item.pnl || item.metric || item.wallet_balance || 0),
          secondary: item.email || item.role || "Active trader",
        }));

        setRows(extracted);
      } catch {
        try {
          const statsResponse = await client.get("/admin/stats");
          if (!mounted) return;
          setRows(buildFallbackRows(statsResponse.data));
        } catch (fallbackError) {
          if (!mounted) return;
          setError(
            fallbackError?.response?.data?.message ||
              fallbackError?.message ||
              "Failed to load leaderboard."
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadLeaderboard();

    return () => {
      mounted = false;
    };
  }, []);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;

    return rows.filter((row) =>
      [row.name, row.secondary].some((value) => String(value || "").toLowerCase().includes(term))
    );
  }, [rows, search]);

  const topThree = filteredRows.slice(0, 3);

  const getIcon = (rank) => {
    if (rank === 1) return <Crown className="h-5 w-5 text-amber-300" />;
    if (rank === 2) return <Trophy className="h-5 w-5 text-slate-300" />;
    return <Medal className="h-5 w-5 text-orange-300" />;
  };

  return (
    <Layout searchValue={search} onSearchChange={setSearch}>
      <div className="space-y-6">
        <section className="rounded-3xl border border-white/10 bg-surface p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-foreground">Leaderboard</h1>
              <p className="mt-2 text-sm text-foreground-muted">
                Top performers, capital leaders, and platform-level ranking signals.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-background-elevated px-4 py-2.5 text-sm text-foreground-muted">
              <Users className="h-4 w-4" />
              {filteredRows.length} ranked entries
            </div>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          {topThree.map((row) => (
            <div
              key={row.id}
              className="rounded-3xl border border-white/10 bg-surface p-5"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-background-elevated">
                  {getIcon(row.rank)}
                </span>
                <span className="text-sm text-foreground-muted">#{row.rank}</span>
              </div>

              <h2 className="mt-5 text-xl font-semibold text-foreground">{row.name}</h2>
              <p className="mt-1 text-sm text-foreground-muted">{row.secondary}</p>
              <p className="mt-6 text-3xl font-semibold text-foreground">{formatValue(row.metric)}</p>
            </div>
          ))}
        </section>

        <section className="rounded-3xl border border-white/10 bg-surface p-5">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-foreground">Full ranking</h2>
            <p className="mt-1 text-sm text-foreground-muted">
              Ordered by the strongest metric available from the backend feed.
            </p>
          </div>

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 7 }).map((_, index) => (
                <div key={index} className="h-16 animate-pulse rounded-2xl bg-background-elevated" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-background-elevated p-8 text-center text-sm text-foreground-muted">
              No leaderboard entries found.
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-white/10">
              <div className="hidden grid-cols-[80px_1.4fr_1fr_160px] gap-4 bg-background-elevated px-5 py-4 text-xs uppercase tracking-[0.16em] text-foreground-muted md:grid">
                <span>Rank</span>
                <span>Trader</span>
                <span>Context</span>
                <span className="text-right">Metric</span>
              </div>

              <div className="divide-y divide-white/5">
                {filteredRows.map((row) => (
                  <div
                    key={row.id}
                    className="grid gap-3 px-4 py-4 md:grid-cols-[80px_1.4fr_1fr_160px] md:items-center md:px-5"
                  >
                    <div className="text-sm font-semibold text-foreground">#{row.rank}</div>

                    <div>
                      <p className="text-sm font-semibold text-foreground">{row.name}</p>
                    </div>

                    <div className="text-sm text-foreground-muted">{row.secondary}</div>

                    <div className="text-sm font-semibold text-foreground md:text-right">
                      {formatValue(row.metric)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}

export default Leaderboard;
