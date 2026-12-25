import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Moon,
  Search,
  Sun,
} from "lucide-react";

import {
  clientPageQueryKeys,
  fetchPublishedHybridPagesForNav,
  fetchPublishedClientPagesForNav,
} from "../../api/clientPageApi";
import { useAuth } from "../../context/AuthContext";
import { useLoading } from "../../context/LoadingContext";
import { useTheme } from "../../context/ThemeContext";
import TopLoadingBar from "../common/TopLoadingBar";
import CommandPalette from "../common/CommandPalette";

function ClientTopNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const menuRef = useRef(null);

  const { user, logout } = useAuth();
  const { pulseLoading } = useLoading();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const { data: items = [], isLoading: loading } = useQuery({
    queryKey: clientPageQueryKeys.publishedNav,
    queryFn: fetchPublishedClientPagesForNav,
  });

  const { data: hybridItems = [] } = useQuery({
    queryKey: clientPageQueryKeys.publishedHybridNav,
    queryFn: fetchPublishedHybridPagesForNav,
  });

  const navItems = useMemo(
    () =>
      items.map((item) => ({
        key: item.id,
        label: item.title,
        path: item.path,
      })),
    [items]
  );

  const hybridNavItems = useMemo(
    () =>
      hybridItems.map((item) => ({
        key: item.key,
        label: item.title,
        path: item.client_path,
      })),
    [hybridItems]
  );

  const featuredPath = navItems[0]?.path || hybridNavItems[0]?.path || null;
  const hasActiveTablePage = navItems.some(
    (item) => item.path === location.pathname
  );

  useEffect(() => {
    if (!menuOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [menuOpen]);

  const goTo = (path) => {
    if (!path || location.pathname === path) return;
    setMenuOpen(false);
    pulseLoading(300);
    navigate(path);
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
      <TopLoadingBar />

      <div className="px-3 py-2 sm:px-5">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-4">
            <button
              type="button"
              onClick={() => goTo(featuredPath)}
              className="flex min-w-0 items-center gap-2 text-slate-900 transition hover:text-sky-700 dark:text-white dark:hover:text-cyan-300"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sky-600 text-white shadow-sm dark:bg-gradient-to-br dark:from-cyan-400 dark:to-indigo-500 dark:text-slate-950 dark:shadow-cyan-500/20">
                <LayoutDashboard size={14} />
              </div>

              <div className="hidden min-w-0 sm:flex flex-col leading-tight">
                <span className="truncate text-sm font-semibold">
                  Network Monitoring
                </span>
                <span className="truncate text-[11px] text-sky-600 dark:text-cyan-400">
                  Client Workspace
                </span>
              </div>
            </button>

            <nav className="hidden min-w-0 items-center gap-3 md:flex">
              <button
                type="button"
                onClick={() => goTo("/client/site-issue-check")}
                className={[
                  "relative inline-flex h-8 items-center text-sm font-semibold transition",
                  location.pathname === "/client/site-issue-check"
                    ? "text-sky-700 dark:text-sky-400"
                    : "text-slate-700 hover:text-sky-700 dark:text-slate-300 dark:hover:text-sky-400",
                ].join(" ")}
              >
                <span className="truncate">Site Issue Check</span>
                <span
                  className={[
                    "absolute inset-x-0 -bottom-2 h-0.5 rounded-full transition",
                    location.pathname === "/client/site-issue-check"
                      ? "bg-sky-600"
                      : "bg-transparent",
                  ].join(" ")}
                />
              </button>

              <button
                type="button"
                onClick={() => goTo("/client/utilization-check")}
                className={[
                  "relative inline-flex h-8 items-center text-sm font-semibold transition",
                  location.pathname === "/client/utilization-check"
                    ? "text-sky-700 dark:text-sky-400"
                    : "text-slate-700 hover:text-sky-700 dark:text-slate-300 dark:hover:text-sky-400",
                ].join(" ")}
              >
                <span className="truncate">Utilization Check</span>
                <span
                  className={[
                    "absolute inset-x-0 -bottom-2 h-0.5 rounded-full transition",
                    location.pathname === "/client/utilization-check"
                      ? "bg-sky-600"
                      : "bg-transparent",
                  ].join(" ")}
                />
              </button>

              <button
                type="button"
                onClick={() => goTo("/client/protection-links")}
                className={[
                  "relative inline-flex h-8 items-center text-sm font-semibold transition",
                  location.pathname === "/client/protection-links"
                    ? "text-sky-700 dark:text-sky-400"
                    : "text-slate-700 hover:text-sky-700 dark:text-slate-300 dark:hover:text-sky-400",
                ].join(" ")}
              >
                <span className="truncate">Protection Links</span>
                <span
                  className={[
                    "absolute inset-x-0 -bottom-2 h-0.5 rounded-full transition",
                    location.pathname === "/client/protection-links"
                      ? "bg-sky-600"
                      : "bg-transparent",
                  ].join(" ")}
                />
              </button>

              {hybridNavItems.map((item) => {
                const isActive = location.pathname === item.path;

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => goTo(item.path)}
                    className={[
                      "relative inline-flex h-8 items-center text-sm font-medium transition",
                      isActive
                        ? "text-sky-700 dark:text-sky-400"
                        : "text-slate-600 hover:text-sky-700 dark:text-slate-300 dark:hover:text-sky-400",
                    ].join(" ")}
                  >
                    <span className="truncate">{item.label}</span>
                    <span
                      className={[
                        "absolute inset-x-0 -bottom-2 h-0.5 rounded-full transition",
                        isActive ? "bg-sky-600" : "bg-transparent",
                      ].join(" ")}
                    />
                  </button>
                );
              })}
            </nav>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className={[
                  "group relative inline-flex h-8 items-center gap-1.5 text-sm font-medium transition",
                  hasActiveTablePage || menuOpen
                    ? "text-sky-700 dark:text-sky-400"
                    : "text-slate-600 hover:text-sky-700 dark:text-slate-300 dark:hover:text-sky-400",
                ].join(" ")}
              >
                <span>Tables</span>
                <ChevronDown
                  size={14}
                  className={`transition ${menuOpen ? "rotate-180" : ""}`}
                />
                <span
                  className={[
                    "absolute inset-x-0 -bottom-2 h-0.5 rounded-full transition",
                    hasActiveTablePage || menuOpen
                      ? "bg-sky-600"
                      : "bg-transparent",
                  ].join(" ")}
                />
              </button>

              {menuOpen && (
                <div className="absolute left-0 top-full z-50 mt-3 min-w-[240px] rounded-xl border border-slate-200 bg-white py-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {loading ? (
                    <div className="px-3 py-2 text-xs text-slate-500">
                      Loading pages...
                    </div>
                  ) : navItems.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-slate-500">
                      No published pages
                    </div>
                  ) : (
                    <div className="max-h-[320px] overflow-y-auto">
                      {navItems.length > 0 && (
                        <div className="px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                          Tables
                        </div>
                      )}

                      {navItems.map((item) => {
                        const isActive = location.pathname === item.path;

                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => goTo(item.path)}
                            className={[
                              "relative flex w-full items-center px-3 py-2 text-left text-sm transition",
                              isActive
                                ? "bg-sky-50 text-sky-800 dark:bg-slate-800 dark:text-sky-400"
                                : "text-slate-700 hover:bg-slate-50 hover:text-sky-800 dark:text-slate-200 dark:hover:bg-slate-800",
                            ].join(" ")}
                          >
                            <span className="truncate">{item.label}</span>
                            {isActive && (
                              <span className="absolute inset-y-1 left-0 w-0.5 bg-sky-600" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              title="Quick Jump / Search Site ID (Ctrl+K)"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 transition hover:border-sky-300 hover:bg-white hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-sky-500 dark:hover:bg-slate-700"
            >
              <Search size={13} />
              <span className="hidden lg:inline">Quick Jump</span>
              <kbd className="hidden rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px] text-slate-500 sm:inline dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={
                isDark
                  ? "Switch to Light Mode (Day Shift)"
                  : "Switch to Dark Mode (Night Shift)"
              }
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
                isDark
                  ? "border-amber-500/40 bg-slate-800 text-amber-300 hover:bg-slate-700"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {isDark ? <Sun size={14} /> : <Moon size={14} />}
              <span className="hidden sm:inline">{isDark ? "Day" : "Night"}</span>
            </button>

            <div className="hidden sm:flex flex-col items-end leading-tight">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {user?.username || "User"}
              </span>
              <span className="text-[11px] capitalize text-sky-600 dark:text-sky-400">
                {user?.role || ""}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpen={() => setPaletteOpen(true)}
        onClose={() => setPaletteOpen(false)}
      />
    </header>
  );
}

export default ClientTopNav;
