"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Crown, Swords, Trophy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/shell/page-hero";
import { arenaService } from "@/lib/services";
import type { ArenaMatchRow, PublicUser } from "@/lib/types";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/stores/auth.store";

export default function ArenaHistoryPage() {
  const user = useAuth((s) => s.user);
  const [history, setHistory] = useState<ArenaMatchRow[]>([]);
  const [leaderboard, setLeaderboard] = useState<PublicUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([arenaService.history(20), arenaService.leaderboard(10)])
      .then(([h, lb]) => {
        setHistory(h);
        setLeaderboard(lb);
      })
      .catch((e: unknown) => {
        toast.error(e instanceof ApiError ? e.message : "Không tải được");
      })
      .finally(() => setLoading(false));
  }, []);

  const me = user?.id ?? "";

  return (
    <div className="relative mx-auto max-w-apple-grid px-md py-lg md:px-lg">
      <PageHero
        eyebrow="Lịch sử & BXH"
        title="Hồ sơ đối kháng"
        accent="đối kháng"
        description={
          user
            ? `ELO ${user.arenaRating} • ${user.arenaWins} thắng / ${user.arenaLosses} thua / ${user.arenaDraws} hoà`
            : undefined
        }
        icon={Trophy}
        tone="fuchsia"
        decorVariant="playful"
        backTo={{ href: "/arena", label: "Đấu trường" }}
        actions={
          <Link href="/arena">
            <Button className="gap-2 bg-gradient-to-r from-fuchsia-500 to-pink-500 text-white hover:from-fuchsia-600 hover:to-pink-600 border-0 shadow-md shadow-fuchsia-500/25">
              <Swords className="size-4" />
              Vào trận
            </Button>
          </Link>
        }
      />

      <section className="mt-lg grid gap-lg lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-apple-lg border border-apple-hairline bg-background p-md">
          <h2 className="px-2 pt-2 text-tagline">20 trận gần nhất</h2>
          {loading && (
            <p className="px-2 py-md text-caption text-muted-foreground">
              Đang tải...
            </p>
          )}
          {!loading && history.length === 0 && (
            <p className="px-2 py-md text-caption text-muted-foreground">
              Chưa có trận nào. Vào hàng chờ để đấu trận đầu tiên!
            </p>
          )}
          <ul className="mt-2 divide-y divide-border">
            {history.map((m) => {
              const meIsA = m.playerAId === me;
              const myCorrect = meIsA ? m.playerACorrect : m.playerBCorrect;
              const myDelta = meIsA ? m.playerARatingDelta : m.playerBRatingDelta;
              const oppName = meIsA ? m.playerBDisplayName : m.playerADisplayName;
              const oppCorrect = meIsA ? m.playerBCorrect : m.playerACorrect;
              const outcome =
                m.winnerUserId === null
                  ? "draw"
                  : m.winnerUserId === me
                    ? "win"
                    : "loss";
              return (
                <li key={m.id} className="flex items-center gap-3 py-2.5 px-2">
                  <span
                    className={`grid size-8 place-items-center rounded-full text-fine-print font-semibold ${
                      outcome === "win"
                        ? "bg-emerald-100 text-emerald-700"
                        : outcome === "loss"
                          ? "bg-red-100 text-red-700"
                          : "bg-muted text-foreground/70"
                    }`}
                  >
                    {outcome === "win" ? "W" : outcome === "loss" ? "L" : "D"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-body-strong truncate">
                      vs {oppName}
                    </p>
                    <p className="text-fine-print text-muted-foreground">
                      {new Date(m.created).toLocaleString("vi-VN")}
                    </p>
                  </div>
                  <span className="text-caption text-muted-foreground">
                    {myCorrect} - {oppCorrect}
                  </span>
                  <span
                    className={`rounded-apple-pill px-2 py-0.5 text-fine-print font-semibold ${
                      myDelta > 0
                        ? "bg-emerald-100 text-emerald-700"
                        : myDelta < 0
                          ? "bg-red-100 text-red-700"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {myDelta > 0 ? "+" : ""}
                    {myDelta} ELO
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-apple-lg border border-apple-hairline bg-background p-md">
          <h2 className="px-2 pt-2 text-tagline">Top ELO toàn hệ thống</h2>
          {loading && (
            <p className="px-2 py-md text-caption text-muted-foreground">
              Đang tải...
            </p>
          )}
          <ol className="mt-2 divide-y divide-border">
            {leaderboard.map((u, idx) => (
              <li key={u.id} className="flex items-center gap-2 py-2 px-2">
                <span
                  className={`grid size-7 place-items-center rounded-full text-fine-print font-semibold ${
                    idx === 0
                      ? "bg-amber-200 text-amber-900"
                      : idx === 1
                        ? "bg-zinc-200 text-zinc-700"
                        : idx === 2
                          ? "bg-orange-200 text-orange-900"
                          : "bg-muted text-foreground/70"
                  }`}
                >
                  {idx === 0 ? <Crown className="size-3.5" /> : idx + 1}
                </span>
                <span className="flex-1 truncate text-body-strong">
                  {u.displayName}
                  {u.id === me && (
                    <span className="ml-1 text-fine-print text-primary">
                      (bạn)
                    </span>
                  )}
                </span>
                <span className="text-caption-strong text-primary">
                  {u.arenaRating}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
