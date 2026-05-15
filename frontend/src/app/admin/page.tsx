"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Trophy, Users } from "lucide-react";

import { userService, vocabularyService } from "@/lib/services";
import type { PublicUser } from "@/lib/types";

export default function AdminOverview() {
  const [topContributors, setTopContributors] = useState<PublicUser[]>([]);
  const [vocabTotal, setVocabTotal] = useState<number | null>(null);
  const [userTotal, setUserTotal] = useState<number | null>(null);

  useEffect(() => {
    userService.leaderboard(5).then(setTopContributors).catch(() => {});
    vocabularyService
      .getPage({ page: 1, limit: 1 })
      .then((r) => setVocabTotal(r.total))
      .catch(() => {});
    userService
      .adminGetPage({ page: 1, limit: 1 })
      .then((r) => setUserTotal(r.total))
      .catch(() => {});
  }, []);

  return (
    <>
      <header>
        <h1 className="text-display-lg tracking-apple">Tổng quan</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Theo dõi nhanh các chỉ số chính của hệ thống.
        </p>
      </header>

      <section className="mt-lg grid gap-md md:grid-cols-3">
        <AdminStatCard
          href="/admin/vocabulary"
          icon={BookOpen}
          label="Từ vựng"
          value={vocabTotal}
        />
        <AdminStatCard
          href="/admin/users"
          icon={Users}
          label="Người dùng"
          value={userTotal}
        />
        <div className="rounded-apple-lg border border-apple-hairline bg-background p-lg">
          <div className="flex items-center gap-2 text-caption-strong text-muted-foreground">
            <Trophy className="size-4 text-primary" />
            BXH đóng góp
          </div>
          <ol className="mt-md space-y-2">
            {topContributors.length === 0 && (
              <li className="text-caption text-muted-foreground">Chưa có dữ liệu.</li>
            )}
            {topContributors.map((u, i) => (
              <li key={u.id} className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-full bg-muted text-fine-print">
                  {i + 1}
                </span>
                <span className="flex-1 truncate text-body">{u.displayName}</span>
                <span className="text-caption-strong text-primary">
                  {u.contributionPoints}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}

function AdminStatCard({
  href,
  icon: Icon,
  label,
  value,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number | null;
}) {
  return (
    <Link
      href={href}
      className="block rounded-apple-lg border border-apple-hairline bg-background p-lg transition-transform hover:-translate-y-0.5 active:scale-[0.99]"
    >
      <div className="flex items-center gap-2 text-caption-strong text-muted-foreground">
        <Icon className="size-4 text-primary" />
        {label}
      </div>
      <p className="mt-2 text-display-md tracking-apple">
        {value === null ? "…" : value}
      </p>
    </Link>
  );
}
