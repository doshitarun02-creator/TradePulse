import { motion } from "framer-motion";
import {
  BarChart3,
  CheckCircle2,
  CircleDollarSign,
  Landmark,
  Plus,
  RefreshCcw,
  Shield,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import client from "../api/client";
import Layout from "../components/Layout";
import Toast from "../components/Toast";

const TABS = [
  { key: "markets", label: "Markets manager", icon: Landmark },
  { key: "users", label: "Users", icon: Users },
  { key: "stats", label: "Stats", icon: BarChart3 },
];

const INITIAL_MARKET_FORM = {
  question: "",
  category: "",
  icon: "📈",
  yes_pool: "500",
  no_pool: "500",
  end_time: "",
};

function extractMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

function formatCurrency(value) {
  return `₹ ${Number(value || 0).toFixed(2)}`;
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getMarketsPayload(responseData) {
  const root = responseData?.data ?? responseData ?? {};
  return root.markets || [];
}

function getUsersPayload(responseData) {
  const root = responseData?.data ?? responseData ?? {};
  return root.users || [];
}

function getStatsPayload(responseData) {
  const root = responseData?.data ?? responseData ?? {};
  return root.stats || {};
}

export default function Admin() {
  const [activeTab, setActiveTab] = useState("markets");
  const [search, setSearch] = useState("");

  const [markets, setMarkets] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);

  const [marketsLoading, setMarketsLoading] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);

  const [marketForm, setMarketForm] = useState(INITIAL_MARKET_FORM);
  const [createLoading, setCreateLoading] = useState(false);
  const [settlingMarketId, setSettlingMarketId] = useState("");
  const [selectedOutcomeByMarket, setSelectedOutcomeByMarket] = useState({});

  const [walletAmountByUser, setWalletAmountByUser] = useState({});
  const [walletLoadingUserId, setWalletLoadingUserId] = useState("");

  const [toast, setToast] = useState(null);

  const filteredMarkets = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return markets;

    return markets.filter((market) =>
      [market.question, market.category, market.status]
        .some((value) => String(value || "").toLowerCase().includes(term))
    );
  }, [markets, search]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;

    return users.filter((user) =>
      [user.name, user.email, user.role]
        .some((value) => String(value || "").toLowerCase().includes(term))
    );
  }, [users, search]);

  const adminCards = useMemo(() => {
    return [
      {
        label: "Total users",
        value: stats?.users?.total ?? users.length,
        icon: Users,
        tone: "text-sky-300 bg-sky-500/15",
      },
      {
        label: "Total markets",
        value: stats?.markets?.total ?? markets.length,
        icon: Landmark,
        tone: "text-violet-300 bg-violet-500/15",
      },
      {
        label: "Open trades",
        value: stats?.trades?.open ?? 0,
        icon: Shield,
        tone: "text-amber-300 bg-amber-500/15",
      },
      {
        label: "Platform balance",
        value: formatCurrency(stats?.wallets?.total_balance ?? 0),
        icon: CircleDollarSign,
        tone: "text-emerald-300 bg-emerald-500/15",
      },
    ];
  }, [stats, users.length, markets.length]);

  const loadMarkets = async () => {
    setMarketsLoading(true);
    try {
      const response = await client.get("/markets");
      setMarkets(getMarketsPayload(response.data));
    } catch (error) {
      setToast({
        type: "error",
        message: extractMessage(error, "Failed to load markets."),
      });
    } finally {
      setMarketsLoading(false);
    }
  };

  const loadUsers = async () => {
    setUsersLoading(true);
    try {
      const response = await client.get("/admin/users");
      setUsers(getUsersPayload(response.data));
    } catch (error) {
      setToast({
        type: "error",
        message: extractMessage(error, "Failed to load users."),
      });
    } finally {
      setUsersLoading(false);
    }
  };

  const loadStats = async () => {
    setStatsLoading(true);
    try {
      const response = await client.get("/admin/stats");
      setStats(getStatsPayload(response.data));
    } catch (error) {
      setToast({
        type: "error",
        message: extractMessage(error, "Failed to load stats."),
      });
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    loadMarkets();
    loadUsers();
    loadStats();
  }, []);

  const handleMarketInputChange = (event) => {
    const { name, value } = event.target;
    setMarketForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const validateMarketForm = () => {
    if (marketForm.question.trim().length < 10) {
      return "Question must be at least 10 characters.";
    }

    if (marketForm.category.trim().length < 2) {
      return "Category must be at least 2 characters.";
    }

    if (!marketForm.icon.trim()) {
      return "Icon is required.";
    }

    const yesPool = Number(marketForm.yes_pool);
    const noPool = Number(marketForm.no_pool);

    if (!Number.isFinite(yesPool) || yesPool < 0) {
      return "YES pool must be a valid non-negative number.";
    }

    if (!Number.isFinite(noPool) || noPool < 0) {
      return "NO pool must be a valid non-negative number.";
    }

    if (!marketForm.end_time) {
      return "End time is required.";
    }

    const endTime = new Date(marketForm.end_time);
    if (Number.isNaN(endTime.getTime()) || endTime <= new Date()) {
      return "End time must be in the future.";
    }

    return "";
  };

  const handleCreateMarket = async (event) => {
    event.preventDefault();

    const validationError = validateMarketForm();
    if (validationError) {
      setToast({ type: "error", message: validationError });
      return;
    }

    setCreateLoading(true);

    try {
      await client.post("/admin/markets", {
        question: marketForm.question.trim(),
        category: marketForm.category.trim(),
        icon: marketForm.icon.trim(),
        yes_pool: Number(marketForm.yes_pool),
        no_pool: Number(marketForm.no_pool),
        end_time: new Date(marketForm.end_time).toISOString(),
      });

      setMarketForm(INITIAL_MARKET_FORM);
      setToast({ type: "success", message: "Market created successfully." });
      await Promise.all([loadMarkets(), loadStats()]);
    } catch (error) {
      setToast({
        type: "error",
        message: extractMessage(error, "Failed to create market."),
      });
    } finally {
      setCreateLoading(false);
    }
  };

  const handleSettleMarket = async (marketId) => {
    const resolvedOutcome = selectedOutcomeByMarket[marketId];

    if (!resolvedOutcome) {
      setToast({ type: "error", message: "Select YES or NO before settlement." });
      return;
    }

    setSettlingMarketId(marketId);

    try {
      await client.patch(`/admin/markets/${marketId}/settle`, {
        resolved_outcome: resolvedOutcome,
      });

      setToast({ type: "success", message: "Market settled successfully." });
      await Promise.all([loadMarkets(), loadStats()]);
    } catch (error) {
      setToast({
        type: "error",
        message: extractMessage(error, "Failed to settle market."),
      });
    } finally {
      setSettlingMarketId("");
    }
  };

  const handleWalletTopUp = async (userId) => {
    const rawAmount = walletAmountByUser[userId];
    const amount = Number(rawAmount);

    if (!Number.isFinite(amount) || amount === 0) {
      setToast({ type: "error", message: "Enter a valid wallet amount." });
      return;
    }

    setWalletLoadingUserId(userId);

    try {
      await client.patch(`/admin/users/${userId}/wallet`, { amount });
      setWalletAmountByUser((prev) => ({ ...prev, [userId]: "" }));
      setToast({ type: "success", message: "Wallet updated successfully." });
      await Promise.all([loadUsers(), loadStats()]);
    } catch (error) {
      setToast({
        type: "error",
        message: extractMessage(error, "Failed to update wallet."),
      });
    } finally {
      setWalletLoadingUserId("");
    }
  };

  return (
    <Layout searchValue={search} onSearchChange={setSearch}>
      <div className="space-y-6">
        <section className="rounded-3xl border border-white/10 bg-surface p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-primary">TradePulse admin</p>
              <h1 className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl">
                Control room
              </h1>
              <p className="mt-2 text-sm text-foreground-muted">
                Manage markets, update users, and monitor platform-wide trading metrics.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                loadMarkets();
                loadUsers();
                loadStats();
              }}
              className="inline-flex h-11 items-center gap-2 rounded-2xl border border-white/10 bg-background-elevated px-4 text-sm text-foreground transition hover:border-primary/30 hover:text-primary"
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh admin data
            </button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {adminCards.map((card) => {
            const Icon = card.icon;

            return (
              <div key={card.label} className="rounded-3xl border border-white/10 bg-surface p-5">
                <div className="flex items-center gap-3">
                  <div className={`rounded-2xl p-3 ${card.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm text-foreground-muted">{card.label}</p>
                    <h2 className="mt-1 text-2xl font-semibold text-foreground">{card.value}</h2>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        <section className="rounded-3xl border border-white/10 bg-surface p-3 sm:p-4">
          <div className="flex flex-wrap gap-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium transition ${
                    isActive
                      ? "bg-primary/15 text-primary"
                      : "text-foreground-muted hover:bg-white/5 hover:text-foreground"
                  }`}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="admin-tab-pill"
                      className="absolute inset-0 rounded-2xl border border-primary/20 bg-primary/10"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  ) : null}
                  <span className="relative z-10 inline-flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {activeTab === "markets" ? (
          <section className="grid gap-6 xl:grid-cols-[0.95fr_1.25fr]">
            <div className="rounded-3xl border border-white/10 bg-surface p-5">
              <div className="mb-5">
                <h2 className="text-xl font-semibold text-foreground">Create market</h2>
                <p className="mt-1 text-sm text-foreground-muted">
                  Add a new binary market with seeded YES and NO pools.
                </p>
              </div>

              <form onSubmit={handleCreateMarket} className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="question" className="text-sm font-medium text-foreground">
                    Question
                  </label>
                  <textarea
                    id="question"
                    name="question"
                    rows="4"
                    value={marketForm.question}
                    onChange={handleMarketInputChange}
                    className="w-full rounded-2xl border border-white/10 bg-background-elevated px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/20"
                    placeholder="Will BTC close above 100k by the end of this month?"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label htmlFor="category" className="text-sm font-medium text-foreground">
                      Category
                    </label>
                    <input
                      id="category"
                      name="category"
                      value={marketForm.category}
                      onChange={handleMarketInputChange}
                      className="h-12 w-full rounded-2xl border border-white/10 bg-background-elevated px-4 text-sm text-foreground outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/20"
                      placeholder="Crypto"
                    />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="icon" className="text-sm font-medium text-foreground">
                      Icon
                    </label>
                    <input
                      id="icon"
                      name="icon"
                      value={marketForm.icon}
                      onChange={handleMarketInputChange}
                      className="h-12 w-full rounded-2xl border border-white/10 bg-background-elevated px-4 text-sm text-foreground outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/20"
                      placeholder="📈"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label htmlFor="yes_pool" className="text-sm font-medium text-foreground">
                      YES pool
                    </label>
                    <input
                      id="yes_pool"
                      name="yes_pool"
                      type="number"
                      min="0"
                      step="0.01"
                      value={marketForm.yes_pool}
                      onChange={handleMarketInputChange}
                      className="h-12 w-full rounded-2xl border border-white/10 bg-background-elevated px-4 text-sm text-foreground outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="no_pool" className="text-sm font-medium text-foreground">
                      NO pool
                    </label>
                    <input
                      id="no_pool"
                      name="no_pool"
                      type="number"
                      min="0"
                      step="0.01"
                      value={marketForm.no_pool}
                      onChange={handleMarketInputChange}
                      className="h-12 w-full rounded-2xl border border-white/10 bg-background-elevated px-4 text-sm text-foreground outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="end_time" className="text-sm font-medium text-foreground">
                    End time
                  </label>
                  <input
                    id="end_time"
                    name="end_time"
                    type="datetime-local"
                    value={marketForm.end_time}
                    onChange={handleMarketInputChange}
                    className="h-12 w-full rounded-2xl border border-white/10 bg-background-elevated px-4 text-sm text-foreground outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={createLoading}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-semibold text-slate-950 transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <Plus className="h-4 w-4" />
                  {createLoading ? "Creating market..." : "Create market"}
                </button>
              </form>
            </div>

            <div className="rounded-3xl border border-white/10 bg-surface p-5">
              <div className="mb-5">
                <h2 className="text-xl font-semibold text-foreground">Markets manager</h2>
                <p className="mt-1 text-sm text-foreground-muted">
                  Review live and settled markets, then settle outcomes when events resolve.
                </p>
              </div>

              {marketsLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <div key={index} className="h-24 animate-pulse rounded-2xl bg-background-elevated" />
                  ))}
                </div>
              ) : filteredMarkets.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 bg-background-elevated p-8 text-center text-sm text-foreground-muted">
                  No markets available.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredMarkets.map((market) => (
                    <div
                      key={market.id}
                      className="rounded-2xl border border-white/10 bg-background-elevated p-4"
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-foreground-muted">
                            <span>{market.category}</span>
                            <span>•</span>
                            <span>{market.status}</span>
                          </div>
                          <h3 className="mt-2 text-base font-semibold text-foreground">
                            {market.icon} {market.question}
                          </h3>
                          <div className="mt-3 flex flex-wrap gap-3 text-sm text-foreground-muted">
                            <span>YES {formatCurrency(market.yes_price)}</span>
                            <span>NO {formatCurrency(market.no_price)}</span>
                            <span>Volume {formatCurrency(market.volume)}</span>
                            <span>Ends {formatDateTime(market.end_time)}</span>
                          </div>
                        </div>

                        {market.status === "settled" ? (
                          <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/15 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
                            <CheckCircle2 className="h-4 w-4" />
                            Settled: {(market.resolved_outcome || "—").toUpperCase()}
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3 sm:flex-row">
                            <select
                              value={selectedOutcomeByMarket[market.id] || ""}
                              onChange={(event) =>
                                setSelectedOutcomeByMarket((prev) => ({
                                  ...prev,
                                  [market.id]: event.target.value,
                                }))
                              }
                              className="h-11 min-w-[130px] rounded-2xl border border-white/10 bg-surface px-4 text-sm text-foreground outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/20"
                            >
                              <option value="" className="bg-slate-900">
                                Outcome
                              </option>
                              <option value="yes" className="bg-slate-900">
                                YES
                              </option>
                              <option value="no" className="bg-slate-900">
                                NO
                              </option>
                            </select>

                            <button
                              type="button"
                              onClick={() => handleSettleMarket(market.id)}
                              disabled={settlingMarketId === market.id}
                              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-slate-950 transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-70"
                            >
                              {settlingMarketId === market.id ? "Settling..." : "Settle"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : null}

        {activeTab === "users" ? (
          <section className="rounded-3xl border border-white/10 bg-surface p-5">
            <div className="mb-5">
              <h2 className="text-xl font-semibold text-foreground">Users</h2>
              <p className="mt-1 text-sm text-foreground-muted">
                Review registered traders and update wallet balances instantly.
              </p>
            </div>

            {usersLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-20 animate-pulse rounded-2xl bg-background-elevated" />
                ))}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-background-elevated p-8 text-center text-sm text-foreground-muted">
                No users available.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredUsers.map((user) => (
                  <div
                    key={user.id}
                    className="grid gap-4 rounded-2xl border border-white/10 bg-background-elevated p-4 lg:grid-cols-[1.3fr_180px_220px]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{user.name || "Unnamed user"}</p>
                      <p className="mt-1 truncate text-sm text-foreground-muted">{user.email}</p>
                      <div className="mt-3 flex flex-wrap gap-3 text-xs uppercase tracking-[0.14em] text-foreground-muted">
                        <span>{user.role}</span>
                        <span>Created {formatDateTime(user.created_at)}</span>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-foreground-muted">
                        Wallet
                      </p>
                      <p className="mt-2 text-lg font-semibold text-foreground">
                        {formatCurrency(user.wallet_balance)}
                      </p>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row">
                      <input
                        type="number"
                        step="0.01"
                        value={walletAmountByUser[user.id] || ""}
                        onChange={(event) =>
                          setWalletAmountByUser((prev) => ({
                            ...prev,
                            [user.id]: event.target.value,
                          }))
                        }
                        className="h-11 flex-1 rounded-2xl border border-white/10 bg-surface px-4 text-sm text-foreground outline-none transition focus:border-primary/30 focus:ring-2 focus:ring-primary/20"
                        placeholder="Top-up amount"
                      />

                      <button
                        type="button"
                        onClick={() => handleWalletTopUp(user.id)}
                        disabled={walletLoadingUserId === user.id}
                        className="inline-flex h-11 items-center justify-center rounded-2xl bg-primary px-4 text-sm font-semibold text-slate-950 transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {walletLoadingUserId === user.id ? "Updating..." : "Update wallet"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {activeTab === "stats" ? (
          <section className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-surface p-5">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Platform stats</h2>
                  <p className="mt-1 text-sm text-foreground-muted">
                    Live operational metrics across users, markets, trades, and wallet balances.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={loadStats}
                  className="inline-flex h-11 items-center gap-2 rounded-2xl border border-white/10 bg-background-elevated px-4 text-sm text-foreground transition hover:border-primary/30 hover:text-primary"
                >
                  <RefreshCcw className="h-4 w-4" />
                  Refresh stats
                </button>
              </div>

              {statsLoading ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index} className="h-28 animate-pulse rounded-2xl bg-background-elevated" />
                  ))}
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-white/10 bg-background-elevated p-5">
                    <p className="text-sm text-foreground-muted">Total users</p>
                    <h3 className="mt-3 text-3xl font-semibold text-foreground">
                      {stats?.users?.total ?? 0}
                    </h3>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-background-elevated p-5">
                    <p className="text-sm text-foreground-muted">Open markets</p>
                    <h3 className="mt-3 text-3xl font-semibold text-foreground">
                      {stats?.markets?.open ?? 0}
                    </h3>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-background-elevated p-5">
                    <p className="text-sm text-foreground-muted">Total volume</p>
                    <h3 className="mt-3 text-3xl font-semibold text-foreground">
                      {formatCurrency(stats?.trades?.total_volume ?? 0)}
                    </h3>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-background-elevated p-5">
                    <p className="text-sm text-foreground-muted">Total wallet balance</p>
                    <h3 className="mt-3 text-3xl font-semibold text-foreground">
                      {formatCurrency(stats?.wallets?.total_balance ?? 0)}
                    </h3>
                  </div>
                </div>
              )}
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
              <div className="rounded-3xl border border-white/10 bg-surface p-5">
                <h3 className="text-lg font-semibold text-foreground">Markets overview</h3>
                <div className="mt-5 space-y-4">
                  <div className="rounded-2xl border border-white/10 bg-background-elevated p-4">
                    <p className="text-sm text-foreground-muted">Total markets</p>
                    <p className="mt-2 text-2xl font-semibold text-foreground">
                      {stats?.markets?.total ?? 0}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-background-elevated p-4">
                    <p className="text-sm text-foreground-muted">Settled markets</p>
                    <p className="mt-2 text-2xl font-semibold text-foreground">
                      {stats?.markets?.settled ?? 0}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-background-elevated p-4">
                    <p className="text-sm text-foreground-muted">Open markets</p>
                    <p className="mt-2 text-2xl font-semibold text-foreground">
                      {stats?.markets?.open ?? 0}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-surface p-5">
                <h3 className="text-lg font-semibold text-foreground">Trades overview</h3>
                <div className="mt-5 space-y-4">
                  <div className="rounded-2xl border border-white/10 bg-background-elevated p-4">
                    <p className="text-sm text-foreground-muted">Total trades</p>
                    <p className="mt-2 text-2xl font-semibold text-foreground">
                      {stats?.trades?.total ?? 0}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-background-elevated p-4">
                    <p className="text-sm text-foreground-muted">Open trades</p>
                    <p className="mt-2 text-2xl font-semibold text-foreground">
                      {stats?.trades?.open ?? 0}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-background-elevated p-4">
                    <p className="text-sm text-foreground-muted">Total P&amp;L</p>
                    <p className="mt-2 text-2xl font-semibold text-foreground">
                      {formatCurrency(stats?.trades?.total_pnl ?? 0)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : null}
      </div>

      <Toast
        open={Boolean(toast)}
        type={toast?.type}
        message={toast?.message}
        onClose={() => setToast(null)}
      />
    </Layout>
  );
}
