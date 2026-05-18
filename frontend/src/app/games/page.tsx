"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Gamepad2,
  Headphones,
  Search,
  Spade,
  Sparkles,
} from "lucide-react";

import { DecorBlobs } from "@/components/decor/decor-blobs";

const GAMES = [
  {
    href: "/games/word-search",
    icon: Search,
    title: "Tìm từ ô chữ",
    body: "Sinh lưới chữ cái từ deck của bạn, tìm các từ ẩn theo hàng / cột.",
    badge: "Vui mắt · Trẻ em",
    tone: "from-violet-500 via-purple-500 to-fuchsia-500",
    bgTone:
      "from-violet-100 to-fuchsia-100 dark:from-violet-500/15 dark:to-fuchsia-500/15",
    emoji: "🔍",
  },
  {
    href: "/games/dictation",
    icon: Headphones,
    title: "Chép chính tả",
    body: "Nghe phát âm và gõ lại chính xác. Luyện kỹ năng nghe kiểu IELTS.",
    badge: "Luyện nghe",
    tone: "from-sky-500 via-cyan-500 to-teal-500",
    bgTone:
      "from-sky-100 to-teal-100 dark:from-sky-500/15 dark:to-teal-500/15",
    emoji: "🎧",
  },
  {
    href: "/games/hangman",
    icon: Spade,
    title: "Người treo cổ",
    body: "Đoán từng chữ cái để cứu mạng. 3 gợi ý mỗi lượt, có bảng xếp hạng điểm.",
    badge: "Kinh điển · Nhớ mặt chữ",
    tone: "from-amber-500 via-orange-500 to-rose-500",
    bgTone:
      "from-amber-100 to-rose-100 dark:from-amber-500/15 dark:to-rose-500/15",
    emoji: "🪢",
  },
];

export default function GamesIndexPage() {
  return (
    <div className="relative mx-auto max-w-apple-grid px-md py-lg md:px-lg">
      <DecorBlobs variant="playful" className="opacity-50" />

      <header className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white px-3 py-1 text-caption-strong shadow-lg shadow-fuchsia-500/25">
          <Gamepad2 className="size-3.5" />
          Trò chơi
        </span>
        <h1 className="mt-md text-display-lg tracking-apple">
          Học vui qua trò chơi
        </h1>
        <p className="mt-1 text-body text-muted-foreground max-w-2xl">
          Mini-game lấy nguyên liệu từ chính deck của bạn — không cần AI, chạy
          được kể cả khi offline. Sẽ có thêm trò chơi mới mỗi lần cập nhật.
        </p>
      </header>

      <section className="relative mt-lg grid gap-md md:grid-cols-2">
        {GAMES.map((g, idx) => {
          const Icon = g.icon;
          return (
            <motion.div
              key={g.href}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: idx * 0.08, duration: 0.4 }}
            >
              <Link
                href={g.href}
                className={`group relative block overflow-hidden rounded-apple-lg border border-apple-hairline bg-gradient-to-br ${g.bgTone} p-lg transition-all hover:-translate-y-1 hover:shadow-xl active:scale-[0.99]`}
              >
                <div
                  aria-hidden
                  className={`pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-gradient-to-br ${g.tone} opacity-30 blur-3xl group-hover:opacity-50 transition-opacity`}
                />
                <div className="relative flex items-start justify-between">
                  <div
                    className={`grid size-12 place-items-center rounded-apple-lg bg-gradient-to-br ${g.tone} text-white shadow-xl`}
                  >
                    <Icon className="size-6" />
                  </div>
                  <span className="rounded-apple-pill border border-apple-hairline bg-background/70 backdrop-blur px-2 py-0.5 text-fine-print text-foreground/70">
                    {g.badge}
                  </span>
                </div>
                <div className="relative mt-md flex items-center gap-2">
                  <h3 className="text-tagline">{g.title}</h3>
                  <span className="text-lg" aria-hidden>
                    {g.emoji}
                  </span>
                </div>
                <p className="relative mt-1 text-body text-foreground/80">{g.body}</p>
                <span className="relative mt-md inline-flex items-center gap-1 text-button-utility text-foreground font-semibold group-hover:gap-2 transition-all">
                  Chơi ngay
                  <ArrowRight className="size-3.5" />
                </span>
              </Link>
            </motion.div>
          );
        })}
      </section>

      <section className="relative mt-lg rounded-apple-lg border border-dashed border-apple-hairline bg-background/60 p-lg text-center">
        <Sparkles className="mx-auto size-5 text-primary" />
        <p className="mt-2 text-body-strong">Sắp có thêm trò chơi mới</p>
        <p className="mt-1 text-caption text-muted-foreground">
          Anagram, Word Match (kéo nối từ ↔ nghĩa) đang nằm trong kế hoạch.
        </p>
      </section>
    </div>
  );
}
