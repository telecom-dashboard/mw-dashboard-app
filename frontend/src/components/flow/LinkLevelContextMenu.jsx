import React, { memo, useEffect, useRef, useState } from "react";

function LinkLevelContextMenu({
  x,
  y,
  node,
  onView,
  onPing,
  onTracePath,
  onOpenIpInfo,
  onLogin,
  onClose,
}) {
  const [position, setPosition] = useState({ x, y });
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const draggingRef = useRef(false);

  useEffect(() => {
    const handleMouseMove = (event) => {
      if (!draggingRef.current) {
        return;
      }

      setPosition({
        x: event.clientX - dragOffsetRef.current.x,
        y: event.clientY - dragOffsetRef.current.y,
      });
    };

    const handleMouseUp = () => {
      draggingRef.current = false;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  if (!node) return null;

  const handleDragStart = (event) => {
    draggingRef.current = true;
    dragOffsetRef.current = {
      x: event.clientX - position.x,
      y: event.clientY - position.y,
    };
  };

  const actionClass =
    "group flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50 hover:text-sky-800";

  return (
    <div
      className="fixed z-[80] w-[290px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-[0_24px_60px_rgba(15,23,42,0.20)] backdrop-blur-md"
      style={{ left: position.x, top: position.y }}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div
        className="cursor-move border-b border-slate-200 bg-gradient-to-r from-slate-50 via-white to-sky-50 px-3 py-2.5 dark:border-slate-800 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900"
        onMouseDown={handleDragStart}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-700">
              Quick Actions
            </div>
            <div className="truncate text-sm font-semibold text-slate-800">
              {node.data?.label || "-"}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-700"
          >
            Close
          </button>
        </div>
      </div>

      <div className="space-y-1.5 p-2">
        <button
          type="button"
          onClick={() => {
            onView(node);
            onClose();
          }}
          className={actionClass}
        >
          <span>1. View</span>
          <span className="text-[10px] text-slate-400 transition group-hover:text-sky-600">
            Open
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onPing(node);
            onClose();
          }}
          className={actionClass}
        >
          <span>2. Ping</span>
          <span className="text-[10px] text-slate-400 transition group-hover:text-sky-600">
            Check
          </span>
        </button>

        {(() => {
          const iduCount = Number(node.data?.uniqueIduIpCount || 0);
          const isAluSingle =
            iduCount <= 1 &&
            (String(node.data?.vendorKey || "").trim().toUpperCase() === "ALU" ||
              String(node.data?.vendor || "").trim().toUpperCase().includes("ALU"));

          return (
            <button
              type="button"
              disabled={isAluSingle}
              title={
                isAluSingle
                  ? "ALU uses Java app (web browser login not supported)"
                  : undefined
              }
              onClick={() => {
                if (isAluSingle) return;
                onLogin(node);
                onClose();
              }}
              className={
                isAluSingle
                  ? "flex w-full cursor-not-allowed items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-slate-400"
                  : actionClass
              }
            >
              <span>3. Login{iduCount > 1 ? ` (${iduCount})` : ""}</span>
              <span className="text-[10px] text-slate-400 transition group-hover:text-sky-600">
                {isAluSingle ? "Java App" : "Open"}
              </span>
            </button>
          );
        })()}

        <button
          type="button"
          onClick={() => {
            onOpenIpInfo(node);
            onClose();
          }}
          className={actionClass}
        >
          <span>4. View and Ping and Login NE/FE IP</span>
          <span className="text-[10px] text-slate-400 transition group-hover:text-sky-600">
            Details
          </span>
        </button>

        {onTracePath && (
          <button
            type="button"
            onClick={() => {
              onTracePath(node);
              onClose();
            }}
            className="group flex w-full items-center justify-between rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-left text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <span>5. Trace Path (Find Break Point)</span>
            <span className="text-[10px] font-bold text-rose-600">
              1-Click
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

export default memo(LinkLevelContextMenu);
