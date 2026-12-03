import type { HeatmapCell } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const LEVEL_CLASSES: Record<HeatmapCell["level"], string> = {
  0: "bg-[#171d24] border-[#222b35]",
  1: "bg-[#6f531d] border-[#8c6823]",
  2: "bg-[#c98d24] border-[#e0a332]",
  3: "bg-[#F7B32B] border-[#fcd06a]",
};

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function ActivityHeatmap({ cells }: { cells: HeatmapCell[] }) {
  const weeks: HeatmapCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  const activeCount = cells.filter((c) => c.total > 0).length;
  const totalWorkouts = cells.reduce((n, c) => n + c.workouts, 0);
  const totalRuns = cells.reduce((n, c) => n + c.runs, 0);
  const consistencyPct = cells.length > 0 ? Math.round((activeCount / cells.length) * 100) : 0;

  let prevMonth = -1;
  const weekMonths = weeks.map((w) => {
    const first = w[0];
    if (!first) return "";
    const m = new Date(`${first.date}T12:00:00Z`).getUTCMonth();
    if (m !== prevMonth) {
      prevMonth = m;
      return MONTH_SHORT[m] ?? "";
    }
    return "";
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_14rem] lg:items-center">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            <strong className="font-mono tabular-nums text-foreground">{activeCount}</strong> active days in the last{" "}
            {weeks.length} weeks
          </span>
          <div className="flex items-center gap-1.5 font-mono text-[0.625rem]">
            <span>Less</span>
            {([0, 1, 2, 3] as const).map((lvl) => (
              <span
                key={lvl}
                className={cn("inline-block size-2.5 rounded-[2px] border", LEVEL_CLASSES[lvl])}
                aria-hidden="true"
              />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex items-end gap-2">
            <div className="grid grid-rows-7 gap-1.5 pb-0.5 font-mono text-[0.5625rem] uppercase text-muted-foreground">
              <span className="flex h-3.5 items-center sm:h-[18px]">D1</span>
              <span className="flex h-3.5 items-center sm:h-[18px]" />
              <span className="flex h-3.5 items-center sm:h-[18px]">D3</span>
              <span className="flex h-3.5 items-center sm:h-[18px]" />
              <span className="flex h-3.5 items-center sm:h-[18px]">D5</span>
              <span className="flex h-3.5 items-center sm:h-[18px]" />
              <span className="flex h-3.5 items-center sm:h-[18px]">D7</span>
            </div>

            <div className="space-y-1.5">
              <div className="grid grid-flow-col gap-1.5 font-mono text-[0.5625rem] uppercase text-muted-foreground">
                {weekMonths.map((label, idx) => (
                  <span key={idx} className="w-3.5 truncate sm:w-[18px]">
                    {label}
                  </span>
                ))}
              </div>
              <div
                className="inline-grid grid-flow-col gap-1.5"
                role="grid"
                aria-label="12-week activity consistency heatmap"
              >
                {weeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-1.5" role="row">
                    {week.map((cell) => (
                      <div
                        key={cell.date}
                        role="gridcell"
                        title={`${cell.date}: ${cell.workouts} strength, ${cell.runs} run`}
                        className={cn(
                          "size-3.5 rounded-[3px] border transition-transform hover:scale-110 sm:size-[18px]",
                          LEVEL_CLASSES[cell.level],
                        )}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 border-t border-border pt-4 lg:grid-cols-1 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
        <div>
          <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">Consistency</div>
          <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-primary">{consistencyPct}%</div>
        </div>
        <div>
          <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">Strength</div>
          <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-foreground">
            {totalWorkouts} <span className="text-xs font-normal text-muted-foreground">sessions</span>
          </div>
        </div>
        <div>
          <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground">Running</div>
          <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-foreground">
            {totalRuns} <span className="text-xs font-normal text-muted-foreground">runs</span>
          </div>
        </div>
      </div>
    </div>
  );
}
