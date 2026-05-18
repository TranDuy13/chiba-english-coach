"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import { flashcardService } from "@/lib/services";
import { PageHero } from "@/components/shell/page-hero";
import { StreakHeatmap } from "@/components/learn/streak-heatmap";
import { TrendingUp } from "lucide-react";
import type { FlashcardStats } from "@/lib/types";
import { ApiError } from "@/lib/api";

const RANGES: { value: number; label: string }[] = [
  { value: 7, label: "7 ngày" },
  { value: 30, label: "30 ngày" },
  { value: 90, label: "90 ngày" },
];

interface Point {
  date: string;
  reviewed: number;
  mastered: number;
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Point[]>([]);
  const [stats, setStats] = useState<FlashcardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([flashcardService.timeseries(days), flashcardService.stats()])
      .then(([series, s]) => {
        setData(series);
        setStats(s);
      })
      .catch((e: unknown) => {
        toast.error(e instanceof ApiError ? e.message : "Không tải được");
      })
      .finally(() => setLoading(false));
  }, [days]);

  const totals = useMemo(() => {
    const reviewed = data.reduce((sum, p) => sum + p.reviewed, 0);
    const activeDays = data.filter((p) => p.reviewed > 0).length;
    const avg = activeDays > 0 ? Math.round(reviewed / activeDays) : 0;
    return { reviewed, activeDays, avg };
  }, [data]);

  const formatDate = (raw: string) => {
    const d = new Date(raw);
    return `${d.getDate()}/${d.getMonth() + 1}`;
  };

  return (
    <div className="relative mx-auto max-w-apple-grid px-md py-lg md:px-lg">
      <PageHero
        eyebrow="Tiến độ học"
        title="Bạn đang đi đúng hướng"
        accent="đúng hướng"
        description={
          loading
            ? "Đang tải dữ liệu..."
            : `${totals.reviewed} lượt ôn trong ${days} ngày qua`
        }
        icon={TrendingUp}
        tone="emerald"
        decorVariant="fresh"
        actions={
          <div className="flex gap-1 rounded-apple-pill bg-muted p-1">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setDays(r.value)}
                className={`rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95 ${
                  days === r.value
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        }
      />

      <section className="mt-lg grid gap-md md:grid-cols-3">
        <StatCard label="Tổng lượt ôn" value={totals.reviewed} hint={`Trong ${days} ngày qua`} />
        <StatCard
          label="Số ngày học"
          value={totals.activeDays}
          hint="Số ngày có ít nhất 1 thẻ ôn"
        />
        <StatCard
          label="Trung bình / ngày"
          value={totals.avg}
          hint="Lượt ôn trên các ngày học"
        />
      </section>

      <section className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-md">
        <h2 className="px-2 pt-2 text-tagline">Heatmap chuỗi học</h2>
        <p className="px-2 pb-md text-fine-print text-muted-foreground">
          Mỗi ô là một ngày — ô đậm hơn nghĩa là ôn nhiều thẻ hơn.
        </p>
        <div className="px-2">
          <StreakHeatmap weeks={26} />
        </div>
      </section>

      <section className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-md">
        <h2 className="px-2 pt-2 text-tagline">Lượt ôn theo ngày</h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id="reviewed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="currentColor" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickFormatter={formatDate}
                tick={{ fontSize: 11, fill: "currentColor", opacity: 0.6 }}
                stroke="hsl(var(--border))"
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "currentColor", opacity: 0.6 }}
                stroke="hsl(var(--border))"
                width={32}
              />
              <Tooltip
                cursor={{ stroke: "currentColor", strokeOpacity: 0.2 }}
                contentStyle={{
                  background: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  fontSize: 12,
                }}
                labelFormatter={(label) => `Ngày ${formatDate(String(label))}`}
                formatter={(value) => [`${Number(value ?? 0)} lượt`, "Đã ôn"]}
              />
              <Area
                type="monotone"
                dataKey="reviewed"
                stroke="currentColor"
                fill="url(#reviewed)"
                strokeWidth={2}
                className="text-primary"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {stats && (
        <section className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg">
          <h2 className="text-tagline">Phân bố theo Leitner box</h2>
          <p className="mt-1 text-caption text-muted-foreground">
            Thẻ ở box cao nghĩa là bạn đã thuộc, nó sẽ ít hiện lại hơn.
          </p>
          <div className="mt-md grid grid-cols-5 gap-3">
            {[1, 2, 3, 4, 5].map((box) => {
              const value = stats.byBox?.[box] ?? 0;
              const ratio = stats.total > 0 ? value / stats.total : 0;
              return (
                <div key={box} className="flex flex-col items-center gap-2">
                  <div className="relative h-32 w-full overflow-hidden rounded-apple-md bg-muted">
                    <div
                      className="absolute bottom-0 left-0 right-0 bg-primary transition-all"
                      style={{ height: `${Math.max(4, ratio * 100)}%` }}
                    />
                  </div>
                  <span className="text-caption-strong">Box {box}</span>
                  <span className="text-fine-print text-muted-foreground">
                    {value} thẻ
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint: string;
}) {
  return (
    <div className="rounded-apple-lg border border-apple-hairline bg-background p-lg">
      <p className="text-caption-strong text-muted-foreground">{label}</p>
      <p className="mt-2 text-display-md tracking-apple">{value}</p>
      <p className="mt-1 text-fine-print text-muted-foreground">{hint}</p>
    </div>
  );
}
