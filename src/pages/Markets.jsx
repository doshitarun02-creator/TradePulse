import { RefreshCcw, TrendingUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import client from "../api/client";
import Layout from "../components/Layout";
import MarketCard from "../components/MarketCard";
import Toast from "../components/Toast";
import TradeModal from "../components/TradeModal";

function extractMarkets(payload) {
  return (
    payload?.data?.markets ||
    payload?.markets ||
    []
  );
}

function extractMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Failed to load markets."
  );
}

function Markets() {
  const [markets, setMarkets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [search, setSearch] = useState("");
  const [activeMarket, setActiveMarket] = useState(null);
  const [toast, setToast] = useState(null);

  const loadMarkets = async (searchValue = "") => {
    setLoading(true);
    setFetchError("");

    try {
      const response = await client.get("/markets", {
        params: searchValue ? { search: searchValue } : {},
      });
      setMarkets(extractMarkets(response.data));
    } catch (error) {
      setFetchError(extractMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMarkets(search);
    }, 250);

    return () => clearTimeout(timer);
  }, [search]);

  const stats = useMemo(() => {
    const totalVolume = markets.reduce((sum, market) => sum + Number(market.volume || 0), 0);
    const totalTraders = markets.reduce((sum, market) => sum + Number(market.traders_count || 0), 0);

    return {
      count: markets.length,
      volume: totalVolume.toFixed(2),
      traders: totalTraders,
    };
  }, [markets]);

  const handleTradeSuccess = (payload) => {
    const updatedMarket = payload?.market;
    if (updatedMarket?.id) {
      setMarkets((prev) =>
        prev.map((item) => (item.id === updatedMarket.id ? { ...item, ...updatedMarket } : item))
      );
    }

    setToast({
      type: "success",
      message: "Trade placed successfully.",
    });
    setActiveMarket(null);
  };

  return (
    <Layout searchValue={search} onSearchChange={setSearch}>
      <div className="space-y-6">
        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-white/10 bg-surface p-5">
            <p className="text-sm text-foreground-muted">Active markets</p>
            <h2 className="mt-3 text-3xl font-semibold text-foreground">{stats.count}</h2>
          </div>

          <div className="rounded-3xl border border-white/10 bg-surface p-5">
            <p className="text-sm text-foreground-muted">Platform volume</p>
            <h2 className="mt-3 text-3xl font-semibold text-foreground">₹ {stats.volume}</h2>
          </div>

          <div className="rounded-3xl border border-white/10 bg-surface p-5">
            <p className="text-sm text-foreground-muted">Market participants</p>
            <h2 className="mt-3 text-3xl font-semibold text-foreground">{stats.traders}</h2>
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-surface p-4 sm:p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Live markets</h1>
              <p className="mt-1 text-sm text-foreground-muted">
                Trade probability-driven opinions in a fast binary market.
              </p>
            </div>

            <button
              type="button"
              onClick={() => loadMarkets(search)}
              className="inline-flex h-11 items-center gap-2 rounded-2xl border border-white/10 bg-background-elevated px-4 text-sm text-foreground transition hover:border-primary/30 hover:text-primary"
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="h-[250px] animate-pulse rounded-3xl border border-white/10 bg-background-elevated"
                />
              ))}
            </div>
          ) : fetchError ? (
            <div className="rounded-3xl border border-red-500/20 bg-red-500/10 p-5 text-sm text-red-300">
              {fetchError}
            </div>
          ) : markets.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-background-elevated px-6 py-16 text-center">
              <TrendingUp className="h-9 w-9 text-foreground-muted" />
              <h3 className="mt-4 text-lg font-medium text-foreground">No markets found</h3>
              <p className="mt-2 max-w-md text-sm text-foreground-muted">
                Try a different search query or refresh to pull the latest listings.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {markets.map((market) => (
                <MarketCard
                  key={market.id}
                  market={market}
                  onTrade={(selectedMarket) => setActiveMarket(selectedMarket)}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <TradeModal
        market={activeMarket}
        open={Boolean(activeMarket)}
        onClose={() => setActiveMarket(null)}
        onSuccess={handleTradeSuccess}
        onError={(message) => setToast({ type: "error", message })}
      />

      <Toast
        open={Boolean(toast)}
        type={toast?.type}
        message={toast?.message}
        onClose={() => setToast(null)}
      />
    </Layout>
  );
}

export default Markets;
