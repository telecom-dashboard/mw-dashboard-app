import { useCallback, useEffect, useMemo } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { adminMenuGroups, adminMenuItems } from "../../constants/adminMenuConfig";
import { fetchLinkLevelFlow, linkLevelQueryKeys } from "../../api/linkLevelApi";
import { useLoading } from "../../context/LoadingContext";

function AdminSidebar({ isOpen, isCollapsed, isMobile, onClose }) {
  const queryClient = useQueryClient();
  const location = useLocation();
  const { pulseLoading } = useLoading();
  const sidebarWidth = isCollapsed ? "w-[68px]" : "w-[232px]";

  const groupedMenuItems = useMemo(() => {
    const visible = [...adminMenuItems]
      .filter((item) => item.visible)
      .sort((a, b) => a.order - b.order);

    return adminMenuGroups
      .map((group) => ({
        ...group,
        items: visible.filter((item) => item.group === group.key),
      }))
      .filter((group) => group.items.length > 0);
  }, []);

  const handleItemClick = useCallback(
    (path) => {
      if (location.pathname !== path) {
        pulseLoading(path === "/admin/link-level" ? 650 : 350);
      }

      if (isMobile && onClose) {
        onClose();
      }
    },
    [isMobile, location.pathname, onClose, pulseLoading]
  );

  const prefetchLinkLevel = useCallback(() => {
    queryClient.prefetchQuery({
      queryKey: linkLevelQueryKeys.flow,
      queryFn: fetchLinkLevelFlow,
    });
  }, [queryClient]);

  useEffect(() => {
    prefetchLinkLevel();
  }, [prefetchLinkLevel]);

  return (
    <>
      {isMobile && isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      <aside
        className={[
          "fixed left-0 top-0 z-50 h-screen border-r border-slate-200 bg-white text-slate-700 shadow-sm transition-all duration-300 dark:border-slate-800/90 dark:bg-slate-950/95 dark:text-slate-200",
          sidebarWidth,
          isOpen ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <div className="flex h-full flex-col">
          <div className="border-b border-slate-200 px-3 py-3 dark:border-slate-800/80">
            <div className="flex items-center justify-between">
              {!isCollapsed && (
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                    Telecom NOC
                  </h2>
                  <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-sky-600 dark:text-cyan-400">
                    MW Operations Console
                  </p>
                </div>
              )}

              {isMobile && (
                <button
                  onClick={onClose}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          <div className="sidebar-scroll flex-1 overflow-y-auto px-2 py-3">
            <div className="space-y-4">
              {groupedMenuItems.map((group, groupIndex) => (
                <div key={group.key}>
                  {!isCollapsed ? (
                    <div className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
                      {group.label}
                    </div>
                  ) : (
                    groupIndex > 0 && (
                      <div className="mx-2 my-2 border-t border-slate-200 dark:border-slate-800" />
                    )
                  )}

                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;

                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          end={item.path === "/admin"}
                          title={item.label}
                          onClick={() => handleItemClick(item.path)}
                          onMouseEnter={
                            item.path === "/admin/link-level"
                              ? prefetchLinkLevel
                              : undefined
                          }
                          onFocus={
                            item.path === "/admin/link-level"
                              ? prefetchLinkLevel
                              : undefined
                          }
                          className={({ isActive }) =>
                            [
                              "group flex items-center rounded-xl px-2.5 py-2 text-xs font-medium transition-all duration-150",
                              isCollapsed ? "justify-center" : "gap-2.5",
                              isActive
                                ? "bg-sky-600 font-semibold text-white shadow-xs dark:bg-gradient-to-r dark:from-cyan-500/20 dark:to-indigo-500/15 dark:text-cyan-300 dark:ring-1 dark:ring-cyan-500/35"
                                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100",
                            ].join(" ")
                          }
                        >
                          <Icon
                            size={16}
                            className="shrink-0 transition-transform duration-150 group-hover:scale-105"
                          />
                          {!isCollapsed && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
