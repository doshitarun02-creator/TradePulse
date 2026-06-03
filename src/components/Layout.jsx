import { Moon, Search, Sun, Wallet } from "lucide-react";
import { useMemo, useState } from "react";

import Sidebar from "./Sidebar";
import { useAuth } from "../context/AuthContext";

function getUserInitials(user) {
  const source = user?.name || user?.email || "TP";
  return source
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function Layout({ children, searchValue = "", onSearchChange }) {
  const { user } = useAuth();
  const [theme, setTheme] = useState("dark");

  const walletBalance = useMemo(() => {
    const value = Number(user?.walletBalance ?? user?.wallet_balance ?? 0);
    return Number.isFinite(value) ? value.toFixed(2) : "0.00";
  }, [user]);

  const initials = useMemo(() => getUserInitials(user), [user]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <Sidebar />

        <div className="flex min-h-screen flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-white/5 bg-background/85 backdrop-blur-xl">
            <div className="flex items-center gap-3 px-4 py-4 sm:px-6 lg:px-8">
              <div className="relative hidden max-w-xl flex-1 md:block">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(event) => onSearchChange?.(event.target.value)}
                  placeholder="Search markets, categories, or events"
                  className="h-11 w-full rounded-2xl border border-white/10 bg-surface pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-foreground-muted focus:border-primary/40 focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="ml-auto flex items-center gap-2 sm:gap-3">
                <div className="hidden items-center gap-2 rounded-2xl border border-emerald-500/15 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300 sm:flex">
                  <Wallet className="h-4 w-4" />
                  <span className="font-medium">₹ {walletBalance}</span>
                </div>

                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-surface text-foreground transition hover:border-primary/30 hover:text-primary"
                  aria-label="Toggle theme"
                >
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>

                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-surface px-2.5 py-2">
                  <div className="hidden text-right sm:block">
                    <p className="text-sm font-medium text-foreground">
                      {user?.name || "Trader"}
                    </p>
                    <p className="text-xs text-foreground-muted">
                      {user?.role === "admin" ? "Administrator" : "Active trader"}
                    </p>
                  </div>

                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-sm font-semibold text-primary">
                    {initials || "TP"}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-4 pb-4 md:hidden sm:px-6">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(event) => onSearchChange?.(event.target.value)}
                  placeholder="Search markets"
                  className="h-11 w-full rounded-2xl border border-white/10 bg-surface pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-foreground-muted focus:border-primary/40 focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-8">{children}</main>
        </div>
      </div>
    </div>
  );
}

export default Layout;
