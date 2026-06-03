import {
  Activity,
  BarChart3,
  BriefcaseBusiness,
  LayoutGrid,
  Shield,
  Trophy,
  LogOut,
} from "lucide-react";
import { NavLink } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

const navItems = [
  {
    label: "Markets",
    path: "/markets",
    icon: LayoutGrid,
  },
  {
    label: "Portfolio",
    path: "/portfolio",
    icon: BriefcaseBusiness,
  },
  {
    label: "Leaderboard",
    path: "/leaderboard",
    icon: Trophy,
  },
  {
    label: "Activity",
    path: "/activity",
    icon: Activity,
  },
  {
    label: "Admin",
    path: "/admin",
    icon: Shield,
    adminOnly: true,
  },
];

function NavItem({ item, mobile = false }) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.path}
      className={({ isActive }) =>
        [
          "group flex items-center gap-3 rounded-2xl transition",
          mobile
            ? "flex-1 flex-col justify-center gap-1 px-2 py-2.5 text-[11px]"
            : "px-4 py-3 text-sm",
          isActive
            ? "bg-primary/15 text-primary"
            : "text-foreground-muted hover:bg-white/5 hover:text-foreground",
        ].join(" ")
      }
    >
      <Icon className={mobile ? "h-4 w-4" : "h-4 w-4"} />
      <span className={mobile ? "truncate" : ""}>{item.label}</span>
    </NavLink>
  );
}

function Sidebar() {
  const { isAdmin, logout } = useAuth();

  const visibleItems = navItems.filter((item) => !item.adminOnly || isAdmin);

  return (
    <>
      <aside className="hidden w-[280px] flex-col border-r border-white/5 bg-[#050b14]/90 px-5 py-6 lg:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">TradePulse</h1>
            <p className="text-xs text-foreground-muted">Opinion trading terminal</p>
          </div>
        </div>

        <nav className="flex-1 space-y-2">
          {visibleItems.map((item) => (
            <NavItem key={item.path} item={item} />
          ))}
        </nav>

        <button
          type="button"
          onClick={logout}
          className="mt-6 flex items-center gap-3 rounded-2xl border border-white/10 bg-surface px-4 py-3 text-sm text-foreground-muted transition hover:border-red-500/20 hover:bg-red-500/10 hover:text-red-300"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </aside>

      <nav className="fixed inset-x-3 bottom-3 z-40 rounded-3xl border border-white/10 bg-[#08101c]/95 p-2 shadow-2xl backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between gap-1">
          {visibleItems.map((item) => (
            <NavItem key={item.path} item={item} mobile />
          ))}
        </div>
      </nav>
    </>
  );
}

export default Sidebar;
