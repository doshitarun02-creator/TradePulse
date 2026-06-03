import { ArrowUpRight, CircleDollarSign, Users } from "lucide-react";

function formatCurrency(value) {
  const amount = Number(value || 0);
  return `₹ ${amount.toFixed(2)}`;
}

function MarketCard({ market, onTrade }) {
  return (
    <article className="group rounded-3xl border border-white/10 bg-background-elevated p-5 transition hover:border-primary/25 hover:bg-surface">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-2xl">
          <span>{market.icon || "📈"}</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-foreground-muted">
              {market.category || "General"}
            </span>
            <span className="text-xs text-foreground-muted">{market.status || "open"}</span>
          </div>

          <h3 className="mt-3 line-clamp-3 text-base font-semibold leading-6 text-foreground sm:text-lg">
            {market.question}
          </h3>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onTrade?.(market)}
          className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-left transition hover:border-emerald-400/30 hover:bg-emerald-500/15"
        >
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-emerald-300">Yes</p>
          <p className="mt-2 text-xl font-semibold text-foreground">{formatCurrency(market.yes_price)}</p>
        </button>

        <button
          type="button"
          onClick={() => onTrade?.({ ...market, preferredSide: "no" })}
          className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-left transition hover:border-red-400/30 hover:bg-red-500/15"
        >
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-red-300">No</p>
          <p className="mt-2 text-xl font-semibold text-foreground">{formatCurrency(market.no_price)}</p>
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 text-sm text-foreground-muted">
        <div className="rounded-2xl border border-white/8 bg-surface/60 px-3 py-3">
          <div className="flex items-center gap-2">
            <CircleDollarSign className="h-4 w-4" />
            <span>Volume</span>
          </div>
          <p className="mt-2 font-medium text-foreground">{formatCurrency(market.volume)}</p>
        </div>

        <div className="rounded-2xl border border-white/8 bg-surface/60 px-3 py-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span>Traders</span>
          </div>
          <p className="mt-2 font-medium text-foreground">{market.traders_count || 0}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onTrade?.(market)}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-surface px-4 py-3 text-sm font-medium text-foreground transition hover:border-primary/30 hover:text-primary"
      >
        Trade now
        <ArrowUpRight className="h-4 w-4" />
      </button>
    </article>
  );
}

export default MarketCard;
