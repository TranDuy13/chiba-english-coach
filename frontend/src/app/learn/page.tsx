"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BookOpen,
  Layers,
  NotebookText,
  Sparkles,
  Trophy,
  ArrowRight,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/stores/auth.store";
import { flashcardService, userService } from "@/lib/services";
import type { FlashcardStats, PublicUser } from "@/lib/types";

export default function LearnHome() {
  const user = useAuth((s) => s.user);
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
    <div className="mx-auto max-w-apple-grid px-md py-lg md:px-lg">
      <motion.section
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4 }}
      >
        <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-primary/10 px-3 py-1 text-caption-strong text-primary">
          <Sparkles className="size-3.5" />
          Xin chào, {user?.displayName ?? "bạn"}
        </span>
        <h1 className="mt-md text-display-lg tracking-apple">
          Học tiếng Anh hôm nay
        </h1>
      </motion.section>

      <section className="mt-lg grid gap-md md:grid-cols-3">
        <StatCard
          label="Cần ôn hôm nay"
          value={stats?.dueToday ?? 0}
          hint="Thẻ flashcard đến hạn"
          tone="primary"
        />
        <StatCard
          label="Đã thuộc"
          value={stats?.mastered ?? 0}
          hint="Từ ở box cao nhất"
          tone="success"
        />
        <StatCard
          label="Tổng deck"
          value={stats?.total ?? 0}
          hint="Tổng số thẻ trong deck"
        />
      </section>

      <section className="mt-lg grid gap-md md:grid-cols-2">
        <QuickCard
          href="/flashcard"
          title="Học Flashcard"
          body="Ôn nhanh các thẻ đến hạn theo thuật toán Leitner."
          icon={Layers}
          cta="Bắt đầu phiên học"
        />
        <QuickCard
          href="/learn/vocabulary"
          title="Khám phá từ vựng"
          body="Lọc theo chủ đề, cấp độ và thêm vào deck của bạn."
          icon={BookOpen}
          cta="Mở thư viện"
        />
        <QuickCard
          href="/notebook"
          title="Sổ tay cá nhân"
          body="Các từ bạn yêu thích, ôn lại bất cứ lúc nào."
          icon={NotebookText}
          cta="Mở sổ tay"
        />
        <QuickCard
          href="/learn/contribute"
          title="Đóng góp từ vựng"
          body="Soạn thẻ mới, giúp đỡ cộng đồng & leo BXH đại sứ."
          icon={Trophy}
          cta="Đóng góp ngay"
        />
      </section>

      <section className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-tagline">Bảng xếp hạng đại sứ tri thức</h2>
          <Trophy className="size-4 text-primary" />
        </div>
        <ol className="mt-md divide-y divide-border">
          {leaderboard.length === 0 && (
            <p className="py-md text-caption text-muted-foreground">
              Chưa có dữ liệu — hãy là người đầu tiên đóng góp!
            </p>
          )}
          {leaderboard.map((u, i) => (
            <li
              key={u.id}
              className="flex items-center gap-3 py-2.5"
            >
              <span className="grid size-7 place-items-center rounded-full bg-muted text-caption-strong text-foreground/70">
                {i + 1}
              </span>
              <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-primary text-caption-strong">
                {u.displayName.charAt(0).toUpperCase()}
              </span>
              <span className="flex-1 truncate text-body-strong">
                {u.displayName}
              </span>
              <span className="text-caption-strong text-primary">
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
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  tone?: "primary" | "success";
}) {
  return (
    <div className="rounded-apple-lg border border-apple-hairline bg-background p-lg">
      <p className="text-caption-strong text-muted-foreground">{label}</p>
      <p
        className={`mt-2 text-display-md tracking-apple ${
          tone === "primary"
            ? "text-primary"
            : tone === "success"
              ? "text-emerald-600"
              : "text-foreground"
        }`}
      >
        {value}
      </p>
      <p className="mt-1 text-fine-print text-muted-foreground">{hint}</p>
    </div>
  );
}

function QuickCard({
  href,
  title,
  body,
  icon: Icon,
  cta,
}: {
  href: string;
  title: string;
  body: string;
  icon: React.ComponentType<{ className?: string }>;
  cta: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-apple-lg border border-apple-hairline bg-background p-lg transition-transform hover:-translate-y-0.5 active:scale-[0.99]"
    >
      <div className="flex items-start justify-between">
        <div className="grid size-10 place-items-center rounded-apple-md bg-primary/10 text-primary">
          <Icon className="size-5" />
        </div>
        <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
      </div>
      <h3 className="mt-md text-tagline">{title}</h3>
      <p className="mt-1 text-body text-muted-foreground">{body}</p>
      <Button variant="ghost" size="sm" className="mt-md gap-1 px-0 text-primary">
        {cta}
        <ArrowRight className="size-3.5" />
      </Button>
    </Link>
  );
}
