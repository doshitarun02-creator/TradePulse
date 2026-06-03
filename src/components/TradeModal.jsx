import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import client from "../api/client";

function extractMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Failed to place trade."
  );
}

function TradeModal({ market, open, onClose, onSuccess, onError }) {
  const [side, setSide] = useState("yes");
  const [quantity, setQuantity] = useState("1");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (market) {
      setSide(market.preferredSide || "yes");
      setQuantity("1");
    }
  }, [market]);

  const currentPrice = useMemo(() => {
    if (!market) return 0;
    return Number(side === "yes" ? market.yes_price : market.no_price) || 0;
  }, [market, side]);

  const totalCost = useMemo(() => {
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) return 0;
    return qty * currentPrice;
  }, [quantity, currentPrice]);

  const potentialProfit = useMemo(() => {
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) return 0;
    return qty * 10 - totalCost;
  }, [quantity, totalCost]);

  const resetAndClose = () => {
    if (loading) return;
    onClose?.();
  };

  const validate = () => {
    const qty = Number(quantity);

    if (!Number.isFinite(qty)) {
      return "Quantity must be a valid number.";
    }

    if (qty <= 0) {
      return "Quantity must be greater than 0.";
    }

    if (qty > 100000) {
      return "Quantity is too large.";
    }

    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const error = validate();
    if (error) {
      onError?.(error);
      return;
    }

    setLoading(true);

    try {
      const response = await client.post("/trade", {
        market_id: market.id,
        side,
        quantity: Number(quantity),
      });

      const payload = response?.data?.data ?? response?.data;
      onSuccess?.(payload);
    } catch (errorResponse) {
      onError?.(extractMessage(errorResponse));
    } finally {
      setLoading(false);
    }
  };

  if (!open || !market) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.22 }}
          className="w-full max-w-lg rounded-t-[28px] border border-white/10 bg-[#08101b] p-5 sm:rounded-[28px] sm:p-6"
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-foreground-muted">
                Place trade
              </p>
              <h3 className="mt-2 text-lg font-semibold text-foreground">
                {market.question}
              </h3>
            </div>

            <button
              type="button"
              onClick={resetAndClose}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-surface text-foreground-muted transition hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSide("yes")}
                className={[
                  "rounded-2xl border px-4 py-3 text-left transition",
                  side === "yes"
                    ? "border-emerald-400/30 bg-emerald-500/15"
                    : "border-white/10 bg-surface hover:border-white/20",
                ].join(" ")}
              >
                <p className="text-xs uppercase tracking-[0.14em] text-emerald-300">Yes</p>
                <p className="mt-2 text-xl font-semibold text-foreground">
                  ₹ {Number(market.yes_price || 0).toFixed(2)}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSide("no")}
                className={[
                  "rounded-2xl border px-4 py-3 text-left transition",
                  side === "no"
                    ? "border-red-400/30 bg-red-500/15"
                    : "border-white/10 bg-surface hover:border-white/20",
                ].join(" ")}
              >
                <p className="text-xs uppercase tracking-[0.14em] text-red-300">No</p>
                <p className="mt-2 text-xl font-semibold text-foreground">
                  ₹ {Number(market.no_price || 0).toFixed(2)}
                </p>
              </button>
            </div>

            <div className="space-y-2">
              <label htmlFor="quantity" className="text-sm font-medium text-foreground">
                Quantity
              </label>
              <input
                id="quantity"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                className="h-12 w-full rounded-2xl border border-white/10 bg-surface px-4 text-sm text-foreground outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/20"
                placeholder="Enter quantity"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-surface p-4">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-foreground-muted">
                  Total cost
                </p>
                <p className="mt-2 text-lg font-semibold text-foreground">
                  ₹ {totalCost.toFixed(2)}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-foreground-muted">
                  Potential profit
                </p>
                <p className="mt-2 text-lg font-semibold text-emerald-300">
                  ₹ {potentialProfit.toFixed(2)}
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-primary text-sm font-semibold text-slate-950 transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? "Submitting trade..." : `Buy ${side.toUpperCase()}`}
            </button>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default TradeModal;
