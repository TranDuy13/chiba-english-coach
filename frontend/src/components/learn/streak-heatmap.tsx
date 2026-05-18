"use client";

import { useEffect, useMemo, useState } from "react";
import { Flame, Loader2, Trophy } from "lucide-react";
import { toast } from "sonner";

import { flashcardService } from "@/lib/services";
import { ApiError } from "@/lib/api";

interface StreakHeatmapProps {
  /** Number of week columns to render. Default 26 (~6 months). */
  weeks?: number;
  /** Tailwind classes for the outer wrapper. */
  className?: string;
}

interface DayPoint {
  date: string;
  reviewed: number;
}

interface CellInfo {
  date: string;
  reviewed: number;
  level: 0 | 1 | 2 | 3 | 4;
}

const VN_WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const VN_MONTHS = [
  "Th1",
  "Th2",
  "Th3",
  "Th4",
  "Th5",
  "Th6",
  "Th7",
  "Th8",
  "Th9",
  "Th10",
  "Th11",
  "Th12",
];

function bucket(reviewed: number): CellInfo["level"] {
  if (reviewed <= 0) return 0;
  if (reviewed <= 2) return 1;
  if (reviewed <= 5) return 2;
  if (reviewed <= 9) return 3;
  return 4;
}

const LEVEL_CLASS: Record<CellInfo["level"], string> = {
  0: "bg-muted",
  1: "bg-emerald-200 dark:bg-emerald-500/25",
  2: "bg-emerald-400 dark:bg-emerald-500/50",
  3: "bg-emerald-600 dark:bg-emerald-400/80",
  4: "bg-emerald-700 dark:bg-emerald-300",
};

/**
 * Splits the daily series into 7-row × N-column grid aligned so each column
 * is a calendar week starting Sunday. Pads the first column with `null`s
 * when the series doesn't start on a Sunday.
 */
function buildColumns(data: DayPoint[]): (CellInfo | null)[][] {
  if (data.length === 0) return [];
  const cells: (CellInfo | null)[] = [];
  const first = new Date(data[0]!.date + "T00:00:00");
  const firstWeekday = first.getDay();
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (const d of data) {
    cells.push({
      date: d.date,
      reviewed: d.reviewed,
      level: bucket(d.reviewed),
    });
  }
  const columns: (CellInfo | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    columns.push(cells.slice(i, i + 7));
  }
  return columns;
}

function deriveStats(data: DayPoint[]) {
  let total = 0;
  let activeDays = 0;
  for (const d of data) {
    total += d.reviewed;
    if (d.reviewed > 0) activeDays++;
  }

  // Current streak: walk backwards. If today (last cell) is empty, allow
  // skipping it once so an inactive morning doesn't break a real streak.
  let current = 0;
  let i = data.length - 1;
  if (i >= 0 && data[i]!.reviewed === 0) i--;
  while (i >= 0 && data[i]!.reviewed > 0) {
    current++;
    i--;
  }

  let longest = 0;
  let run = 0;
  for (const d of data) {
    if (d.reviewed > 0) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }

  return { total, activeDays, current, longest };
}

function formatVNDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

export function StreakHeatmap({
  weeks = 26,
  className,
}: StreakHeatmapProps) {
  const [data, setData] = useState<DayPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const days = weeks * 7;
    flashcardService
      .timeseries(days)
      .then((rows) => {
        if (!cancelled)
          setData(rows.map((r) => ({ date: r.date, reviewed: r.reviewed })));
      })
      .catch((e) => {
        if (!cancelled)
          toast.error(
            e instanceof ApiError ? e.message : "Không tải được heatmap",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [weeks]);

  const columns = useMemo(() => buildColumns(data), [data]);
  const stats = useMemo(() => deriveStats(data), [data]);

  // Month label per column: show only on the column where a new month begins
  // (i.e. the column contains the 1st–7th of the month at the top of stack).
  const monthLabels = useMemo(() => {
    return columns.map((col) => {
      const firstReal = col.find((c) => c !== null) as CellInfo | undefined;
      if (!firstReal) return "";
      const d = new Date(firstReal.date + "T00:00:00");
      // Mark the first column of each calendar month: any day from 1–7 wins.
      if (d.getDate() <= 7) return VN_MONTHS[d.getMonth()] ?? "";
      return "";
    });
  }, [columns]);

  return (
    <div className={className}>
      <div className="grid gap-md sm:grid-cols-3">
        <StatPill
          icon={<Flame className="size-4" />}
          label="Chuỗi hiện tại"
          value={`${stats.current} ngày`}
          tone="orange"
        />
        <StatPill
          icon={<Trophy className="size-4" />}
          label="Kỷ lục"
          value={`${stats.longest} ngày`}
          tone="amber"
        />
        <StatPill
          icon={<span className="text-base">📊</span>}
          label={`${weeks} tuần qua`}
          value={`${stats.total} lượt · ${stats.activeDays} ngày học`}
          tone="emerald"
        />
      </div>

      {loading ? (
        <div className="mt-md flex items-center gap-2 text-fine-print text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Đang tải heatmap...
        </div>
      ) : columns.length === 0 ? (
        <p className="mt-md text-fine-print text-muted-foreground">
          Chưa có lượt ôn nào trong {weeks} tuần qua.
        </p>
      ) : (
        <div className="mt-md overflow-x-auto pb-1">
          <div className="inline-flex flex-col gap-1 min-w-full">
            {/* Month labels */}
            <div
              className="grid pl-7 text-fine-print text-muted-foreground"
              style={{
                gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
                columnGap: 2,
              }}
            >
              {monthLabels.map((label, i) => (
                <span key={i} className="h-3 leading-3">
                  {label}
                </span>
              ))}
            </div>
            <div className="flex gap-1">
              {/* Weekday legend (Mon/Wed/Fri only to avoid clutter) */}
              <div className="flex w-6 flex-col gap-[2px] pr-1 text-fine-print text-muted-foreground">
                {VN_WEEKDAYS.map((w, i) => (
                  <span
                    key={w}
                    className="flex h-3 items-center"
                    style={{ visibility: i % 2 === 1 ? "visible" : "hidden" }}
                  >
                    {w}
                  </span>
                ))}
              </div>
              {/* Cells: 7 rows × N columns */}
              <div className="flex gap-[2px]">
                {columns.map((col, ci) => (
                  <div key={ci} className="flex flex-col gap-[2px]">
                    {Array.from({ length: 7 }).map((_, ri) => {
                      const cell = col[ri];
                      if (!cell) {
                        return (
                          <span
                            key={ri}
                            className="size-3 rounded-[3px] bg-transparent"
                          />
                        );
                      }
                      return (
                        <span
                          key={ri}
                          title={`${formatVNDate(cell.date)} — ${cell.reviewed} lượt`}
                          className={`size-3 rounded-[3px] border border-black/5 dark:border-white/5 ${LEVEL_CLASS[cell.level]}`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
            {/* Legend */}
            <div className="mt-2 flex items-center gap-2 pl-7 text-fine-print text-muted-foreground">
              <span>Ít</span>
              {([0, 1, 2, 3, 4] as CellInfo["level"][]).map((lvl) => (
                <span
                  key={lvl}
                  className={`size-3 rounded-[3px] border border-black/5 dark:border-white/5 ${LEVEL_CLASS[lvl]}`}
                />
              ))}
              <span>Nhiều</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatPill({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "orange" | "amber" | "emerald";
}) {
  const toneClass =
    tone === "orange"
      ? "from-orange-500/15 to-red-500/15 text-orange-700 dark:text-orange-300"
      : tone === "amber"
        ? "from-amber-500/15 to-yellow-500/15 text-amber-700 dark:text-amber-300"
        : "from-emerald-500/15 to-teal-500/15 text-emerald-700 dark:text-emerald-300";
  return (
    <div
      className={`flex items-center gap-3 rounded-apple-lg border border-apple-hairline bg-gradient-to-br ${toneClass} p-md`}
    >
      <span className="grid size-9 place-items-center rounded-full bg-background/70 backdrop-blur">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-caption-strong text-muted-foreground">{label}</p>
        <p className="truncate text-body-strong">{value}</p>
      </div>
    </div>
  );
}
