import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Gamepad2,
  Layers,
  NotebookText,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import { SiteHeader } from "@/components/shell/site-header";
import { DecorBlobs } from "@/components/decor/decor-blobs";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: Layers,
    title: "Flashcard Leitner",
    body: "Thuật toán giãn cách khoa học: từ khó hiện thường xuyên, từ thuộc rồi nghỉ dài hơi.",
    tone: "from-sky-50 to-indigo-50 dark:from-sky-500/10 dark:to-indigo-500/10 text-sky-700 dark:text-sky-300",
    iconTone: "bg-gradient-to-br from-sky-400 to-indigo-500 text-white",
  },
  {
    icon: BookOpen,
    title: "Thư viện từ vựng",
    body: "Hàng nghìn từ, cụm, idiom được cộng đồng đóng góp — lọc theo chủ đề & cấp độ.",
    tone: "from-rose-50 to-amber-50 dark:from-rose-500/10 dark:to-amber-500/10 text-rose-700 dark:text-rose-300",
    iconTone: "bg-gradient-to-br from-rose-400 to-amber-400 text-white",
  },
  {
    icon: NotebookText,
    title: "Sổ tay cá nhân",
    body: "Lưu lại từ yêu thích, ghi chú riêng, ôn lại bất cứ khi nào bạn rảnh.",
    tone: "from-emerald-50 to-teal-50 dark:from-emerald-500/10 dark:to-teal-500/10 text-emerald-700 dark:text-emerald-300",
    iconTone: "bg-gradient-to-br from-emerald-400 to-teal-500 text-white",
  },
  {
    icon: Trophy,
    title: "BXH Đại sứ",
    body: "Đóng góp từ vựng để leo bảng xếp hạng, lan tỏa kiến thức cho cộng đồng.",
    tone: "from-amber-50 to-orange-50 dark:from-amber-500/10 dark:to-orange-500/10 text-amber-700 dark:text-amber-300",
    iconTone: "bg-gradient-to-br from-amber-400 to-orange-500 text-white",
  },
  {
    icon: Swords,
    title: "Đấu trường 1vs1",
    body: "Thi đấu real-time, xếp hạng ELO. Học cùng bạn bè vui gấp đôi.",
    tone: "from-fuchsia-50 to-pink-50 dark:from-fuchsia-500/10 dark:to-pink-500/10 text-fuchsia-700 dark:text-fuchsia-300",
    iconTone: "bg-gradient-to-br from-fuchsia-500 to-pink-500 text-white",
  },
  {
    icon: Gamepad2,
    title: "Trò chơi học vui",
    body: "Tìm từ ô chữ, chép chính tả — game tĩnh nhưng dễ gây nghiện cho mọi lứa tuổi.",
    tone: "from-violet-50 to-indigo-50 dark:from-violet-500/10 dark:to-indigo-500/10 text-violet-700 dark:text-violet-300",
    iconTone: "bg-gradient-to-br from-violet-500 to-indigo-500 text-white",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />

      {/* Hero — animated gradient blobs behind */}
      <section className="relative overflow-hidden bg-background">
        <DecorBlobs variant="playful" />
        <div className="relative mx-auto max-w-apple-text px-md py-section text-center md:px-lg">
          <span className="inline-flex items-center gap-1.5 rounded-apple-pill border border-primary/20 bg-background/80 backdrop-blur px-3 py-1 text-caption-strong text-primary shadow-sm">
            <Sparkles className="size-3.5" />
            Học tiếng Anh — mã nguồn mở
          </span>
          <h1 className="mt-md text-hero-display text-foreground tracking-apple text-balance">
            Coach tiếng Anh của bạn,
            <br />
            <span className="bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 bg-clip-text text-transparent">
              khoa học và miễn phí.
            </span>
          </h1>
          <p className="mx-auto mt-md max-w-2xl text-lead text-muted-foreground">
            Học từ vựng theo Leitner, lưu sổ tay riêng, đóng góp kho học liệu cho
            các em học sinh — tất cả trong một nền tảng nhẹ và đẹp.
          </p>
          <div className="mt-lg flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register">
              <Button
                size="lg"
                className="gap-2 rounded-apple-pill px-6 py-3 h-12 text-button-large bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-600 hover:to-indigo-600 text-white border-0 shadow-lg shadow-indigo-500/25"
              >
                Bắt đầu học ngay <ArrowRight className="size-4" />
              </Button>
            </Link>
            <Link href="/login">
              <Button
                variant="ghost"
                size="lg"
                className="rounded-apple-pill px-6 py-3 h-12 text-button-large"
              >
                Đã có tài khoản
              </Button>
            </Link>
          </div>

          {/* Mini stats strip */}
          <div className="mt-xl flex flex-wrap justify-center gap-3 text-caption">
            <Pill icon="🔥" label="Streak hằng ngày" />
            <Pill icon="🎯" label="Flashcard Leitner" />
            <Pill icon="🧠" label="Nghe → đoán nghĩa" />
            <Pill icon="🎮" label="Word Search · Dictation" />
            <Pill icon="🏆" label="BXH ELO 1v1" />
          </div>
        </div>
      </section>

      {/* Feature tiles — colorful */}
      <section className="relative bg-secondary overflow-hidden">
        <div className="relative mx-auto grid max-w-apple-grid gap-md px-md py-section md:grid-cols-2 md:px-lg lg:grid-cols-3">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className={`group relative overflow-hidden rounded-apple-lg border border-apple-hairline bg-gradient-to-br ${f.tone} p-lg transition-transform hover:-translate-y-1`}
              >
                <div
                  className={`grid size-11 place-items-center rounded-apple-md ${f.iconTone} shadow-lg`}
                >
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-md text-tagline text-foreground">{f.title}</h3>
                <p className="mt-2 text-body text-foreground/80">{f.body}</p>
                {/* Decorative gloss */}
                <div className="pointer-events-none absolute -right-8 -top-8 size-24 rounded-full bg-white/40 blur-2xl dark:bg-white/5" />
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA — dark tile with gradient highlight */}
      <section className="relative overflow-hidden bg-foreground text-background">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_30%,rgba(56,189,248,0.25),transparent_45%),radial-gradient(circle_at_80%_70%,rgba(232,121,249,0.25),transparent_45%)]"
        />
        <div className="mx-auto max-w-apple-text px-md py-section text-center md:px-lg">
          <h2 className="text-display-md tracking-apple">
            Mọi học sinh đều xứng đáng có một coach tốt.
          </h2>
          <p className="mt-md text-lead-airy text-background/80">
            Chiba English Coach miễn phí, mở mã, và xây bởi cộng đồng. Tham gia
            ngay để bắt đầu hành trình của bạn.
          </p>
          <div className="mt-lg flex justify-center">
            <Link href="/register">
              <Button
                size="lg"
                className="rounded-apple-pill bg-background !text-foreground hover:bg-background/90 px-6 py-3 h-12 text-button-large shadow-2xl shadow-sky-500/20"
              >
                Tạo tài khoản miễn phí
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto max-w-apple-grid px-md py-6 text-center text-fine-print text-muted-foreground md:px-lg">
          © {new Date().getFullYear()} Chiba English Coach — Open source for
          better English.
        </div>
      </footer>
    </>
  );
}

function Pill({ icon, label }: { icon: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-apple-pill border border-apple-hairline bg-background/80 backdrop-blur px-3 py-1.5 text-caption text-foreground/80">
      <span aria-hidden>{icon}</span>
      {label}
    </span>
  );
}
