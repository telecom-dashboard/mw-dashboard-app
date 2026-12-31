import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  Command,
  Database,
  GitBranch,
  History,
  LayoutDashboard,
  Moon,
  Radio,
  Search,
  SearchCheck,
  Shield,
  Sun,
  Upload,
  Users,
  X,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";

const ADMIN_PAGES = [
  { id: "p-home", label: "NOC Command Home", subtitle: "/admin", path: "/admin", icon: LayoutDashboard },
  { id: "p-ll", label: "Link Level & Trace", subtitle: "Topology + 1-Click Path Trace", path: "/admin/link-level", icon: GitBranch },
  { id: "p-prot", label: "Protection Links", subtitle: "POP-to-POP Protection Topology", path: "/admin/protection-links", icon: Shield },
  { id: "p-util", label: "Utilization Check", subtitle: "All Radio Links + Vendor Breakdown", path: "/admin/utilization-check", icon: Activity },
  { id: "p-issue", label: "Site Issue Check", subtitle: "5-Tracker Instant Site Lookup", path: "/admin/site-issue-check", icon: SearchCheck },
  { id: "p-master-upload", label: "Master Network Upload", subtitle: "One-Click MW Level & Total Link Sync", path: "/admin/master-upload", icon: Upload },
  { id: "p-link-summary", label: "Link Summary", subtitle: "Network Data (60 Cols)", path: "/admin/link-summary", icon: Radio },
  { id: "p-total-link", label: "MW Total Link", subtitle: "Network Data (IP, Port & Protocol)", path: "/admin/mw-total-links", icon: Database },
  { id: "p-conn", label: "Site Connectivity", subtitle: "Network Data", path: "/admin/site-connectivity", icon: Database },
  { id: "p-dep", label: "Site Dependency", subtitle: "Network Data", path: "/admin/site-dependencies", icon: Database },
  { id: "p-upload", label: "Tracker Excel Upload", subtitle: "Upload 5 MW Excel Trackers", path: "/admin/site-issue-upload", icon: Upload },
  { id: "p-users", label: "Users", subtitle: "Administration", path: "/admin/users", icon: Users },
  { id: "p-audit", label: "Audit Logs", subtitle: "Administration", path: "/admin/audit-logs", icon: History },
];

const CLIENT_PAGES = [
  { id: "c-issue", label: "Site Issue Check", subtitle: "5-Tracker Instant Site Lookup", path: "/client/site-issue-check", icon: SearchCheck },
  { id: "c-util", label: "Utilization Check", subtitle: "All Radio Links + Vendor Breakdown", path: "/client/utilization-check", icon: Activity },
  { id: "c-prot", label: "Protection Links", subtitle: "POP-to-POP Protection Topology", path: "/client/protection-links", icon: Shield },
];

export default function CommandPalette({ open, onClose, onOpen }) {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const inputRef = useRef(null);

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const isAdmin =
    typeof user?.role === "string" && user.role.trim().toLowerCase() === "admin";
  const basePath = isAdmin ? "/admin" : "/client";

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) {
          onClose();
        } else {
          onOpen();
        }
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [open, onOpen, onClose]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo(() => {
    const cleaned = query.trim();
    const upper = cleaned.toUpperCase();
    const lower = cleaned.toLowerCase();
    const result = [];

    // Direct Site ID / Link ID quick actions when user types 2+ chars
    if (cleaned.length >= 2) {
      if (isAdmin) {
        result.push({
          id: `site-trace-${upper}`,
          group: "Quick Site Actions",
          label: `Trace "${upper}" in Link Level`,
          subtitle: `Open topology, auto-trace POP path & check 5 trackers`,
          icon: GitBranch,
          accent: "sky",
          action: () =>
            navigate(`/admin/link-level?site=${encodeURIComponent(upper)}&trace=1`),
        });
      }
      result.push({
        id: `site-issues-${upper}`,
        group: "Quick Site Actions",
        label: `Check Site Issues for "${upper}"`,
        subtitle: "Search across all 5 MW trackers",
        icon: SearchCheck,
        accent: "rose",
        action: () =>
          navigate(`${basePath}/site-issue-check?site=${encodeURIComponent(upper)}`),
      });
      result.push({
        id: `site-prot-${upper}`,
        group: "Quick Site Actions",
        label: `Check Protection Links for "${upper}"`,
        subtitle: "Inspect POP-to-POP SVLAN protection routes",
        icon: Shield,
        accent: "emerald",
        action: () =>
          navigate(`${basePath}/protection-links?q=${encodeURIComponent(upper)}`),
      });
      result.push({
        id: `site-util-${upper}`,
        group: "Quick Site Actions",
        label: `Check Utilization for "${upper}"`,
        subtitle: "Inspect all weekly & high-utilization links",
        icon: Activity,
        accent: "amber",
        action: () =>
          navigate(`${basePath}/utilization-check?q=${encodeURIComponent(upper)}`),
      });
    }

    const pages = isAdmin ? ADMIN_PAGES : CLIENT_PAGES;
    pages.forEach((p) => {
      if (
        !lower ||
        p.label.toLowerCase().includes(lower) ||
        p.subtitle.toLowerCase().includes(lower) ||
        p.path.toLowerCase().includes(lower)
      ) {
        result.push({
          ...p,
          group: "Navigation",
          action: () => navigate(p.path),
        });
      }
    });

    if (
      !lower ||
      "dark".includes(lower) ||
      "light".includes(lower) ||
      "night".includes(lower) ||
      "day".includes(lower) ||
      "theme".includes(lower)
    ) {
      result.push({
        id: "action-theme",
        group: "Preferences",
        label: isDark ? "Switch to Day Mode (Light)" : "Switch to Night Mode (Dark)",
        subtitle: "Toggle NOC color theme",
        icon: isDark ? Sun : Moon,
        action: () => toggleTheme(),
      });
    }

    return result;
  }, [query, isAdmin, basePath, isDark, navigate, toggleTheme]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const executeItem = (item) => {
    if (!item) return;
    onClose();
    item.action();
  };

  const handleInputKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      executeItem(items[selectedIndex]);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center bg-slate-950/55 px-3 pt-16 backdrop-blur-xs sm:pt-24"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Type a Site ID (e.g. MAW2242), page name, or 'night'..."
            className="w-full bg-transparent text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching commands or pages. Type any Site ID to trace or look up issues.
            </div>
          ) : (
            <div className="space-y-0.5">
              {items.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === selectedIndex;
                const showGroupHeader =
                  idx === 0 || items[idx - 1].group !== item.group;

                return (
                  <div key={item.id}>
                    {showGroupHeader && (
                      <div className="px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {item.group}
                      </div>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => executeItem(item)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${
                        active
                          ? "bg-sky-50 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100"
                          : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70"
                      }`}
                    >
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          active
                            ? "bg-sky-600 text-white"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold">
                          {item.label}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.subtitle}
                        </div>
                      </div>
                      {active && (
                        <span className="shrink-0 rounded border border-sky-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:border-sky-700 dark:bg-slate-800 dark:text-sky-300">
                          Enter ↵
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
            <Command className="h-3 w-3" />K Quick Jump
          </span>
        </div>
      </div>
    </div>
  );
}
