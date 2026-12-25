export default function LinkLevelLegend({ onHide }) {
  return (
    <div className="absolute right-3 top-3 z-20 w-[220px] rounded-xl border border-slate-200 bg-white/95 p-2.5 shadow-md backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95">
      <div className="mb-1.5 flex items-center justify-between">
        <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Legend
        </div>
        <button
          type="button"
          onClick={onHide}
          className="rounded border border-slate-300 px-1.5 py-0.5 text-[9px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Hide
        </button>
      </div>

      <div className="space-y-2">
        <div>
          <div className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Site
          </div>
          <div className="grid grid-cols-2 gap-1">
            <div className="border border-[#8BC34A] bg-[#C6E0B4] px-1.5 py-1 text-center text-[9px] font-semibold text-slate-800">
              NEC
            </div>
            <div className="border border-[#8DB3E2] bg-[#D9E2F3] px-1.5 py-1 text-center text-[9px] font-semibold text-slate-800">
              ZTE
            </div>
            <div className="border border-[#E8B200] bg-[#FFF200] px-1.5 py-1 text-center text-[9px] font-semibold text-slate-800">
              ALU
            </div>
            <div className="border border-dashed border-[#FF4D4F] bg-white px-1.5 py-1 text-center text-[9px] font-semibold text-slate-800">
              SIAE
            </div>
            <div className="col-span-2 border border-dotted border-[#2F5597] bg-white px-1.5 py-1 text-center text-[9px] font-semibold text-slate-800">
              Planned
            </div>
          </div>
        </div>

        <div>
          <div className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Link
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span className="inline-block h-[2px] w-6 bg-[#8BC34A]" />
              NEC
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span className="inline-block h-[2px] w-6 bg-[#8DB3E2]" />
              ZTE
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span className="inline-block h-[2px] w-6 bg-[#E8B200]" />
              ALU
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span
                className="inline-block h-[2px] w-6"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to right, #FF4D4F 0, #FF4D4F 5px, transparent 5px, transparent 8px)",
                }}
              />
              SIAE
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span
                className="inline-block h-[2px] w-6"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to right, #2F5597 0, #2F5597 2px, transparent 2px, transparent 5px)",
                }}
              />
              Planned
            </div>
          </div>
        </div>

        <div className="border border-slate-200 bg-slate-50 px-2 py-1 text-[9px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          Highlighted path shows selected route to POP
        </div>
      </div>
    </div>
  );
}
