"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BookOpen,
  Flame,
  Gamepad2,
  Layers,
  NotebookText,
  Sparkles,
  Swords,
  Trophy,
  ArrowRight,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { DecorBlobs } from "@/components/decor/decor-blobs";
import { useAuth } from "@/stores/auth.store";
import { useStreak } from "@/stores/streak.store";
import { flashcardService, userService } from "@/lib/services";
import type { FlashcardStats, PublicUser } from "@/lib/types";

export default function LearnHome() {
  const user = useAuth((s) => s.user);
  const streak = useStreak((s) => s.current);
  const [stats, setStats] = useState<FlashcardStats | null>(null);
  const [leaderboard, setLeaderboard] = useState<PublicUser[]>([]);

  useEffect(() => {
    flashcardService.stats().then(setStats).catch(() => {});
    userService
      .leaderboard(5)
      .then(setLeaderboard)
      .catch(() => {});
  }, []);

  return (
    <div className="relative mx-auto max-w-apple-grid px-md py-lg md:px-lg">
      <DecorBlobs variant="cool" className="opacity-60" />

      <motion.section
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="relative"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-primary/10 px-3 py-1 text-caption-strong text-primary">
            <Sparkles className="size-3.5" />
            Xin chào, {user?.displayName ?? "bạn"}
          </span>
          {streak > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-amber-500/15 px-3 py-1 text-caption-strong text-amber-700 dark:text-amber-300">
              <Flame className="size-3.5" />
              {streak} ngày liên tiếp
            </span>
          )}
          {user?.achievement && (
            <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-violet-500/15 px-3 py-1 text-caption-strong text-violet-700 dark:text-violet-300">
              <Trophy className="size-3.5" />
              {user.achievement.label}
            </span>
          )}
        </div>
        <h1 className="mt-md text-display-lg tracking-apple">
          Học tiếng Anh hôm nay
        </h1>
        <p className="mt-1 text-body text-muted-foreground">
          Đi qua các thẻ đến hạn, đóng góp từ vựng và đấu trí với cộng đồng.
        </p>
      </motion.section>

      {/* Stat cards — each with its own gradient tone */}
      <section className="mt-lg grid gap-md md:grid-cols-3">
        <StatCard
          icon={Flame}
          label="Cần ôn hôm nay"
          value={stats?.dueToday ?? 0}
          hint="Thẻ flashcard đến hạn"
          tone="from-rose-100 to-orange-100 dark:from-rose-500/15 dark:to-orange-500/15"
          iconTone="bg-gradient-to-br from-rose-400 to-orange-400 text-white"
          valueClass="text-rose-600 dark:text-rose-300"
        />
        <StatCard
          icon={Trophy}
          label="Đã thuộc"
          value={stats?.mastered ?? 0}
          hint="Từ ở box cao nhất"
          tone="from-emerald-100 to-teal-100 dark:from-emerald-500/15 dark:to-teal-500/15"
          iconTone="bg-gradient-to-br from-emerald-400 to-teal-500 text-white"
          valueClass="text-emerald-600 dark:text-emerald-300"
        />
        <StatCard
          icon={Layers}
          label="Tổng deck"
          value={stats?.total ?? 0}
          hint="Tổng số thẻ trong deck"
          tone="from-sky-100 to-indigo-100 dark:from-sky-500/15 dark:to-indigo-500/15"
          iconTone="bg-gradient-to-br from-sky-400 to-indigo-500 text-white"
          valueClass="text-sky-600 dark:text-sky-300"
        />
      </section>

      {/* Quick actions — colorful */}
      <section className="mt-lg grid gap-md md:grid-cols-2 lg:grid-cols-3">
        <QuickCard
          href="/flashcard"
          title="Học Flashcard"
          body="Ôn nhanh các thẻ đến hạn theo Leitner."
          icon={Layers}
          cta="Bắt đầu phiên học"
          tone="from-sky-500 to-indigo-500"
        />
        <QuickCard
          href="/learn/vocabulary"
          title="Khám phá từ vựng"
          body="Lọc theo chủ đề, cấp độ và thêm vào deck."
          icon={BookOpen}
          cta="Mở thư viện"
          tone="from-rose-500 to-amber-500"
        />
        <QuickCard
          href="/notebook"
          title="Sổ tay cá nhân"
          body="Các từ bạn yêu thích, ôn lại bất cứ lúc nào."
          icon={NotebookText}
          cta="Mở sổ tay"
          tone="from-emerald-500 to-teal-500"
        />
        <QuickCard
          href="/games"
          title="Trò chơi học vui"
          body="Word Search · Dictation — học mà như chơi."
          icon={Gamepad2}
          cta="Vào sân chơi"
          tone="from-violet-500 to-fuchsia-500"
        />
        <QuickCard
          href="/arena"
          title="Đấu trường 1vs1"
          body="Real-time 5 câu / 60 giây. Leo BXH ELO."
          icon={Swords}
          cta="Tìm trận"
          tone="from-fuchsia-500 to-pink-500"
        />
        <QuickCard
          href="/learn/contribute"
          title="Đóng góp từ vựng"
          body="Soạn thẻ mới, giúp đỡ cộng đồng & leo BXH đại sứ."
          icon={Trophy}
          cta="Đóng góp ngay"
          tone="from-amber-500 to-orange-500"
        />
      </section>

      <section className="mt-lg rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-500/10 dark:to-orange-500/10 p-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-tagline flex items-center gap-2">
            <Trophy className="size-5 text-amber-500" />
            Bảng xếp hạng đại sứ tri thức
          </h2>
        </div>
        <ol className="mt-md divide-y divide-border/60">
          {leaderboard.length === 0 && (
            <p className="py-md text-caption text-muted-foreground">
              Chưa có dữ liệu — hãy là người đầu tiên đóng góp!
            </p>
          )}
          {leaderboard.map((u, i) => (
            <li key={u.id} className="flex items-center gap-3 py-2.5">
              <span
                className={`grid size-8 place-items-center rounded-full text-caption-strong ${
                  i === 0
                    ? "bg-gradient-to-br from-amber-300 to-amber-500 text-white shadow-md"
                    : i === 1
                      ? "bg-gradient-to-br from-zinc-300 to-zinc-400 text-white shadow-md"
                      : i === 2
                        ? "bg-gradient-to-br from-orange-300 to-orange-500 text-white shadow-md"
                        : "bg-muted text-foreground/70"
                }`}
              >
                {i + 1}
              </span>
              <span className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground text-caption-strong">
                {u.displayName.charAt(0).toUpperCase()}
              </span>
              <span className="flex-1 truncate text-body-strong">
                {u.displayName}
              </span>
              <span className="rounded-apple-pill bg-background px-2 py-0.5 text-caption-strong text-primary border border-apple-hairline">
                {u.contributionPoints} điểm
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone,
  iconTone,
  valueClass,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  hint: string;
  tone: string;
  iconTone: string;
  valueClass: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-apple-lg border border-apple-hairline bg-gradient-to-br ${tone} p-lg`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-caption-strong text-foreground/80">{label}</p>
        <div className={`grid size-9 place-items-center rounded-apple-md ${iconTone} shadow-md`}>
          <Icon className="size-4" />
        </div>
      </div>
      <p className={`mt-2 text-display-md tracking-apple ${valueClass}`}>{value}</p>
      <p className="mt-1 text-fine-print text-foreground/60">{hint}</p>
      <div className="pointer-events-none absolute -right-6 -bottom-6 size-24 rounded-full bg-white/30 blur-2xl dark:bg-white/5" />
    </div>
  );
}

function QuickCard({
  href,
  title,
  body,
  icon: Icon,
  cta,
  tone,
}: {
  href: string;
  title: string;
  body: string;
  icon: React.ComponentType<{ className?: string }>;
  cta: string;
  tone: string;
}) {
  return (
    <Link
      href={href}
      className="group relative overflow-hidden rounded-apple-lg border border-apple-hairline bg-background p-lg transition-all hover:-translate-y-1 hover:shadow-lg active:scale-[0.99]"
    >
      {/* Gradient corner */}
      <div
        aria-hidden
        className={`pointer-events-none absolute -top-12 -right-12 size-32 rounded-full bg-gradient-to-br ${tone} opacity-20 blur-2xl group-hover:opacity-40 transition-opacity`}
      />
      <div className="relative flex items-start justify-between">
        <div className={`grid size-11 place-items-center rounded-apple-md bg-gradient-to-br ${tone} text-white shadow-lg`}>
          <Icon className="size-5" />
        </div>
        <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
      </div>
      <h3 className="relative mt-md text-tagline">{title}</h3>
      <p className="relative mt-1 text-body text-muted-foreground">{body}</p>
      <Button
        variant="ghost"
        size="sm"
        className="relative mt-md gap-1 px-0 text-primary group-hover:gap-2 transition-all"
      >
        {cta}
        <ArrowRight className="size-3.5" />
      </Button>
    </Link>
  );
}
