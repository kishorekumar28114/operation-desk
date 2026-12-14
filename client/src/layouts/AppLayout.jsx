import { useState } from "react";
import { ArrowUpRight, ClipboardList, FileClock, LayoutDashboard, LogOut, Menu, Users, X } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const navigation = [
  { label: "Overview", icon: LayoutDashboard, roles: ["Admin", "Manager"] },
  { label: "Incidents", icon: ClipboardList, roles: ["Admin", "Manager", "Developer"] },
  { label: "Change requests", icon: FileClock, roles: ["Admin", "Manager", "Developer"] },
  { label: "Users", icon: Users, roles: ["Admin", "Manager"] },
  { label: "Audit logs", icon: FileClock, roles: ["Admin"] },
];

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-workspace lg:grid lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="relative flex min-h-16 items-center justify-between bg-navy-900 px-5 text-white lg:min-h-screen lg:flex-col lg:items-stretch lg:px-4 lg:py-6">
        <Link className="flex items-center gap-3 font-semibold tracking-tight" to="/">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/10">OD</span>
          <span>OpsDesk</span>
        </Link>
        <div className="flex items-center gap-1 lg:hidden">
          <button
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <button aria-label="Sign out" className="rounded-lg p-2 text-slate-300 hover:bg-white/10" onClick={signOut}>
            <LogOut size={19} />
          </button>
        </div>
        <nav
          aria-label="Main navigation"
          className={`${menuOpen ? "absolute inset-x-0 top-full z-10 block bg-navy-900 px-4 pb-4 shadow-lg" : "hidden"} space-y-1 lg:static lg:mt-10 lg:block lg:bg-transparent lg:p-0 lg:shadow-none`}
        >
          {navigation.filter((item) => item.roles.includes(user.role)).map((item) => {
            const Icon = item.icon;
            return (
              item.label === "Overview" ? (
                <NavLink
                  to="/"
                  className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
                    isActive ? "bg-white/10 font-medium text-white" : "text-slate-300"
                  }`}
                  key={item.label}
                  onClick={() => setMenuOpen(false)}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              ) : item.label === "Incidents" ? (
                <NavLink
                  to="/incidents"
                  className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
                    isActive ? "bg-white/10 font-medium text-white" : "text-slate-300"
                  }`}
                  key={item.label}
                  onClick={() => setMenuOpen(false)}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              ) : item.label === "Change requests" ? (
                <NavLink
                  to="/changes"
                  className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
                    isActive ? "bg-white/10 font-medium text-white" : "text-slate-300"
                  }`}
                  key={item.label}
                  onClick={() => setMenuOpen(false)}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              ) : (
                <div
                  aria-disabled="true"
                  className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-300"
                  key={item.label}
                  title="Available in a later frontend milestone"
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
              )
            );
          })}
        </nav>
        <div className="hidden border-t border-white/10 pt-5 lg:mt-auto lg:block">
          <div className="flex items-center gap-3 px-2">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-indigo-400/20 text-xs font-semibold text-indigo-100">{initials}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{user.name}</p>
              <p className="text-xs text-slate-400">{user.role}</p>
            </div>
          </div>
          <button className="mt-4 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-300 hover:bg-white/10 hover:text-white" onClick={signOut}>
            <LogOut size={17} aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>
      <div className="flex min-h-screen min-w-0 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 lg:px-10">
          <div>
            <p className="text-sm font-semibold text-slate-900">Operations workspace</p>
            <p className="mt-0.5 text-xs text-slate-500">Signed in as {user.email}</p>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">{user.role}</span>
        </header>
        <main className="w-full flex-1 p-5 sm:p-8 lg:p-10">
          <Outlet />
        </main>
        <footer className="flex items-center justify-between border-t border-slate-200 px-6 py-4 text-xs text-slate-500 lg:px-10">
          <span>OpsDesk · IT operations</span>
          <span className="inline-flex items-center gap-1">Connected account <ArrowUpRight size={13} /></span>
        </footer>
      </div>
    </div>
  );
}
