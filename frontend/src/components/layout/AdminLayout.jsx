import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useLoading } from "../../context/LoadingContext";
import { useTheme } from "../../context/ThemeContext";
import AdminSidebar from "./AdminSidebar";
import TopLoadingBar from "../common/TopLoadingBar";
import CommandPalette from "../common/CommandPalette";
import {
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Search,
  Sun,
} from "lucide-react";
import { useEffect, useState } from "react";

function AdminLayout() {
  const { user, logout } = useAuth();
  const { pulseLoading } = useLoading();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [isMobile, setIsMobile] = useState(window.innerWidth < 992);
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 992);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 992;
      setIsMobile(mobile);

      if (mobile) {
        setIsSidebarOpen(false);
        setIsSidebarCollapsed(false);
      } else {
        setIsSidebarOpen(true);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleMenuClick = () => {
    pulseLoading(250);
    setIsSidebarOpen((prev) => !prev);
  };

  const toggleSidebarCollapse = () => {
    if (!isMobile && isSidebarOpen) {
      pulseLoading(200);
      setIsSidebarCollapsed((prev) => !prev);
    }
  };

  const goAdminHome = () => {
    if (location.pathname === "/admin") return;
    pulseLoading(350);
    navigate("/admin");
  };

  const sidebarWidthClass =
    !isSidebarOpen || isMobile
      ? "lg:ml-0"
      : isSidebarCollapsed
      ? "lg:ml-[68px]"
      : "lg:ml-[232px]";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <CommandPalette
        open={paletteOpen}
        onOpen={() => setPaletteOpen(true)}
        onClose={() => setPaletteOpen(false)}
      />

      <AdminSidebar
        isOpen={isSidebarOpen}
        isCollapsed={isSidebarCollapsed}
        isMobile={isMobile}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className={`min-h-screen transition-all duration-300 ${sidebarWidthClass}`}>
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
          <TopLoadingBar />

          <div className="flex h-12 items-center justify-between px-3 sm:px-4">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                onClick={handleMenuClick}
                title="Toggle sidebar"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-sky-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white"
              >
                <Menu size={16} />
              </button>

              {!isMobile && isSidebarOpen && (
                <button
                  onClick={toggleSidebarCollapse}
                  title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-sky-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white"
                >
                  {isSidebarCollapsed ? (
                    <PanelLeftOpen size={16} />
                  ) : (
                    <PanelLeftClose size={16} />
                  )}
                </button>
              )}

              <button
                onClick={goAdminHome}
                className="flex items-center gap-2 px-1 py-1 transition hover:text-sky-700 dark:hover:text-cyan-300"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-white shadow-xs dark:bg-gradient-to-br dark:from-cyan-400 dark:to-indigo-500 dark:text-slate-950 dark:shadow-lg dark:shadow-cyan-500/20">
                  <LayoutDashboard size={15} />
                </div>

                <div className="hidden sm:flex flex-col items-start leading-tight">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Network Monitoring
                  </span>
                  <span className="text-[11px] text-sky-600 dark:text-cyan-400">
                    Admin Console
                  </span>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                title="Quick Jump / Search Site ID (Ctrl+K or Cmd+K)"
                className="inline-flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 transition hover:border-sky-300 hover:bg-white hover:text-sky-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-cyan-500/40 dark:hover:text-cyan-300"
              >
                <Search size={13} />
                <span className="hidden md:inline">Quick Jump...</span>
                <kbd className="hidden rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 sm:inline dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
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
                    ? "border-amber-500/35 bg-slate-900 text-amber-300 hover:border-amber-400/60 hover:bg-slate-800"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {isDark ? <Sun size={14} /> : <Moon size={14} />}
                <span className="hidden sm:inline">
                  {isDark ? "Day" : "Night"}
                </span>
              </button>

              <div className="hidden sm:flex flex-col items-end leading-tight">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {user?.username || "Admin"}
                </span>
                <span className="text-[11px] capitalize text-sky-600 dark:text-cyan-400">
                  {user?.role || ""}
                </span>
              </div>

              <button
                onClick={handleLogout}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 hover:text-sky-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white"
              >
                <LogOut size={14} />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </header>

        <main className="p-2.5 sm:p-3.5 lg:p-4">
          <div className="min-h-[calc(100vh-72px)] rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs sm:p-3.5 lg:p-4 dark:border-slate-800/90 dark:bg-slate-900/70">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
