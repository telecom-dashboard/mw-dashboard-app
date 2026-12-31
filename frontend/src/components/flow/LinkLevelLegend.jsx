import { useTheme } from "../../context/ThemeContext";

export default function LinkLevelLegend({ onHide }) {
  const { isDark } = useTheme();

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
            <div className="border border-[#8BC34A] bg-[#C6E0B4] px-1.5 py-1 text-center text-[9px] font-semibold text-slate-900 dark:border-[#4ADE80] dark:bg-[#166534] dark:text-[#DCFCE7]">
              NEC
            </div>
            <div className="border border-[#8DB3E2] bg-[#D9E2F3] px-1.5 py-1 text-center text-[9px] font-semibold text-slate-900 dark:border-[#38BDF8] dark:bg-[#0369A1] dark:text-[#E0F2FE]">
              ZTE
            </div>
            <div className="border border-[#E8B200] bg-[#FFF200] px-1.5 py-1 text-center text-[9px] font-semibold text-slate-900 dark:border-[#FACC15] dark:bg-[#EAB308] dark:text-[#0F172A]">
              ALU
            </div>
            <div className="border border-dashed border-[#FF4D4F] bg-white px-1.5 py-1 text-center text-[9px] font-semibold text-slate-900 dark:border-[#F87171] dark:bg-[#450A0A] dark:text-[#FECACA]">
              SIAE
            </div>
            <div className="border border-dotted border-[#2F5597] bg-white px-1.5 py-1 text-center text-[9px] font-semibold text-slate-900 dark:border-[#818CF8] dark:bg-[#172554] dark:text-[#DBEAFE]">
              Planned
            </div>
            <div className="border border-dashed border-[#9A3412] bg-[#C55A11] px-1.5 py-1 text-center text-[9px] font-semibold text-white dark:border-[#FB923C] dark:bg-[#B45309] dark:text-[#FEF3C7]">
              Section Fiber
            </div>
          </div>
        </div>

        <div>
          <div className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Link
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span className="inline-block h-[2px] w-6 bg-[#8BC34A] dark:bg-[#4ADE80]" />
              NEC
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span className="inline-block h-[2px] w-6 bg-[#8DB3E2] dark:bg-[#38BDF8]" />
              ZTE
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span className="inline-block h-[2px] w-6 bg-[#E8B200] dark:bg-[#FACC15]" />
              ALU
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span
                className="inline-block h-[2px] w-6"
                style={{
                  backgroundImage: isDark
                    ? "repeating-linear-gradient(to right, #F87171 0, #F87171 5px, transparent 5px, transparent 8px)"
                    : "repeating-linear-gradient(to right, #FF4D4F 0, #FF4D4F 5px, transparent 5px, transparent 8px)",
                }}
              />
              SIAE
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span
                className="inline-block h-[2px] w-6"
                style={{
                  backgroundImage: isDark
                    ? "repeating-linear-gradient(to right, #818CF8 0, #818CF8 2px, transparent 2px, transparent 5px)"
                    : "repeating-linear-gradient(to right, #2F5597 0, #2F5597 2px, transparent 2px, transparent 5px)",
                }}
              />
              Planned
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-700 dark:text-slate-300">
              <span
                className="inline-block h-[2.5px] w-6"
                style={{
                  backgroundImage: isDark
                    ? "repeating-linear-gradient(to right, #FB923C 0, #FB923C 5px, transparent 5px, transparent 8px)"
                    : "repeating-linear-gradient(to right, #C55A11 0, #C55A11 5px, transparent 5px, transparent 8px)",
                }}
              />
              Section Fiber
            </div>
          </div>
        </div>

        <div className="space-y-1 border border-slate-200 bg-slate-50 px-2 py-1.5 text-[9px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <div className="flex items-center gap-1.5">
            <span className="inline-block rounded-full bg-violet-600 px-1.5 py-0.5 text-[7px] font-extrabold tracking-wider text-white dark:bg-violet-500">
              MATCH
            </span>
            <span>Selected / searched site</span>
          </div>
          <div>Highlighted path shows selected route to POP</div>
        </div>
      </div>
    </div>
  );
}
