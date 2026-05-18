import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BookOpen,
  Flame,
  Gamepad2,
  Headphones,
  Heart,
  Layers,
  Sparkles,
  Spade,
  Star,
  Swords,
  Trophy,
  Volume2,
  Zap,
} from "lucide-react";

import { SiteHeader } from "@/components/shell/site-header";
import { DecorBlobs } from "@/components/decor/decor-blobs";
import { Button } from "@/components/ui/button";
import {
  ArenaMock,
  FeatureBullet,
  FlashcardMock,
  GamesMock,
  HangmanMock,
  HeatmapMock,
  LeaderboardMock,
  ListenMock,
  NotebookMock,
  StreakMock,
} from "@/components/landing/feature-mocks";

const STATS = [
  { label: "Mã nguồn mở", value: "100%", icon: Heart },
  { label: "Trò chơi tích hợp", value: "6+", icon: Gamepad2 },
  { label: "Chế độ học", value: "8", icon: Sparkles },
  { label: "Không phí ẩn", value: "0 ₫", icon: Zap },
];

const FEATURES: Feature[] = [
  {
    eyebrow: "Flashcard · Leitner",
    title: "Học từ vựng theo thuật toán giãn cách khoa học",
    accent: "thuật toán giãn cách",
    description:
      "Mỗi từ chạy theo Leitner 5 hộp: trả lời đúng — đẩy sang hộp xa hơn, sai — quay về hộp 1. Ứng dụng tự nhắc bạn ôn đúng lúc bạn sắp quên.",
    bullets: [
      "Thẻ 3D lật mượt, vuốt trái/phải để chấm điểm",
      "Auto-phát âm khi mở thẻ · chỉnh tốc độ 0.25× → 2×",
      "Tab Toàn deck · Đã thuộc · Học lại — tổ chức theo ngày",
    ],
    cta: { href: "/flashcard", label: "Vào học Flashcard" },
    tone: "sky",
    Visual: FlashcardMock,
    accentBg:
      "from-sky-50 via-background to-indigo-50 dark:from-sky-500/10 dark:to-indigo-500/10",
  },
  {
    eyebrow: "Listen mode",
    title: "Nghe và đoán nghĩa kiểu IELTS",
    accent: "đoán nghĩa",
    description:
      "Mở phiên trắc nghiệm chỉ với phát âm — không nhìn từ. Bạn chọn nghĩa trong 4 phương án. Phù hợp luyện phản xạ và phân biệt từ.",
    bullets: [
      "4 phương án xáo trộn từ chính deck của bạn",
      "Trả lời sai sẽ tự reveal đáp án + cho phép xem lại",
      "Kết hợp với mini-game Dictation để gõ lại chính tả",
    ],
    cta: { href: "/games/dictation", label: "Thử Dictation" },
    tone: "violet",
    Visual: ListenMock,
    accentBg:
      "from-violet-50 via-background to-fuchsia-50 dark:from-violet-500/10 dark:to-fuchsia-500/10",
  },
  {
    eyebrow: "Đấu trường 1vs1",
    title: "Real-time PvP — leo BXH ELO",
    accent: "Real-time PvP",
    description:
      "5 câu trắc nghiệm, 60 giây. Đáp đúng và nhanh hơn đối thủ. Hệ thống ghép cặp tự động qua Socket.IO, cập nhật ELO sau mỗi trận.",
    bullets: [
      "Đếm ngược thời gian thực, hết giờ tự nộp",
      "Xem lại từng câu — ai sai, ai nhanh nhất câu nào",
      "Lưu thẳng từ vừa thua vào sổ tay để ôn lại",
    ],
    cta: { href: "/arena", label: "Vào đấu trường" },
    tone: "fuchsia",
    Visual: ArenaMock,
    accentBg:
      "from-rose-50 via-background to-fuchsia-50 dark:from-rose-500/10 dark:to-fuchsia-500/10",
  },
  {
    eyebrow: "Sổ tay cá nhân",
    title: "Lưu từ yêu thích — học lại bất cứ khi nào",
    accent: "Lưu từ yêu thích",
    description:
      "Trái tim một cú click. Từ vựng bạn tự đóng góp cũng pin sẵn vào đây cho đến khi admin duyệt. Group theo ngày để chọn lượt ôn linh hoạt.",
    bullets: [
      "Nhóm theo Hôm nay · Hôm qua · N ngày trước",
      "Chọn cả nhóm ngày hoặc từng từ → Ôn ngay tại trang",
      "Xuất PDF in offline để học không cần mạng",
    ],
    cta: { href: "/notebook", label: "Mở sổ tay" },
    tone: "rose",
    Visual: NotebookMock,
    accentBg:
      "from-rose-50 via-background to-pink-50 dark:from-rose-500/10 dark:to-pink-500/10",
  },
  {
    eyebrow: "Trò chơi học vui",
    title: "Mini-game lấy nguyên liệu từ chính deck của bạn",
    accent: "Mini-game",
    description:
      "Word Search và Dictation thiết kế cho trẻ em. Không cần AI, chạy được kể cả khi offline. Mỗi lần chơi lại sinh lưới chữ mới.",
    bullets: [
      "Word Search 12×12 — vuốt chọn hàng ngang/dọc",
      "Dictation 10 câu nghe — gõ lại có chấm điểm",
      "Hangman đoán chữ — 6 mạng · 3 gợi ý · BXH điểm",
    ],
    cta: { href: "/games", label: "Vào sân chơi" },
    tone: "amber",
    Visual: GamesMock,
    accentBg:
      "from-amber-50 via-background to-orange-50 dark:from-amber-500/10 dark:to-orange-500/10",
  },
  {
    eyebrow: "Hangman · Người treo cổ",
    title: "Đoán chữ cái — học từ vựng theo phong cách cổ điển",
    accent: "Đoán chữ cái",
    description:
      "Mỗi lượt là một từ bí ẩn. Bạn có 6 mạng để đoán đúng từng chữ cái, kèm 3 gợi ý mỗi ván. Đoán càng nhanh, càng ít gợi ý → điểm càng cao. Hết ván, từ vừa chơi tự lưu vào sổ tay.",
    bullets: [
      "6 mạng · 3 gợi ý mỗi ván · điểm tính theo độ dài & sinh mạng còn lại",
      "Nguồn từ: deck Leitner · sổ tay yêu thích · hoặc kho cộng đồng",
      "BXH tổng điểm tích lũy — top 10 hiển thị ngay trang chơi",
    ],
    cta: { href: "/games/hangman", label: "Chơi Hangman" },
    tone: "emerald",
    Visual: HangmanMock,
    accentBg:
      "from-emerald-50 via-background to-lime-50 dark:from-emerald-500/10 dark:to-lime-500/10",
  },
  {
    eyebrow: "Streak & Heatmap",
    title: "Nhìn cả hành trình học trong một biểu đồ",
    accent: "cả hành trình học",
    description:
      "Mỗi ngày ôn ít nhất 1 thẻ → một ô heatmap sáng lên. 26 tuần dữ liệu trải dài thành lưới, giúp bạn thấy rõ chuỗi liên tiếp, ngày nghỉ, và nhịp học đang đi lên hay chững lại.",
    bullets: [
      "Heatmap 7×26 ô — đậm theo số lượt ôn trong ngày",
      "Tự tính chuỗi hiện tại + kỷ lục dài nhất từ lịch sử thật",
      "Hiển thị ở Trang chủ, Phân tích và Hồ sơ — luôn trong tầm mắt",
    ],
    cta: { href: "/learn/analytics", label: "Xem heatmap" },
    tone: "orange",
    Visual: HeatmapMock,
    accentBg:
      "from-orange-50 via-background to-amber-50 dark:from-orange-500/10 dark:to-amber-500/10",
  },
  {
    eyebrow: "Cộng đồng",
    title: "BXH Đại sứ tri thức — học là cho đi",
    accent: "Đại sứ tri thức",
    description:
      "Soạn từ vựng → admin duyệt → cộng đồng cùng học. Mỗi từ được duyệt +1 điểm, leo bảng xếp hạng tuần. Mở mã, mở dữ liệu, mở cộng đồng.",
    bullets: [
      "Quy trình duyệt minh bạch (pending → approved/rejected)",
      "Báo cáo nội dung xấu — 5 lượt là tự ẩn",
      "Toàn bộ dữ liệu nằm trên repo open-source",
    ],
    cta: { href: "/learn/contribute", label: "Trở thành đại sứ" },
    tone: "emerald",
    Visual: LeaderboardMock,
    accentBg:
      "from-emerald-50 via-background to-amber-50 dark:from-emerald-500/10 dark:to-amber-500/10",
  },
];

const STEPS = [
  {
    icon: Sparkles,
    title: "Tạo tài khoản",
    desc: "Đăng ký bằng email trong 10 giây. Không cần xác thực OTP.",
  },
  {
    icon: BookOpen,
    title: "Thêm vào deck",
    desc: "Chọn từ thư viện hoặc tự thêm từ riêng. Auto-pin vào sổ tay.",
  },
  {
    icon: Layers,
    title: "Học theo Leitner",
    desc: "Mỗi ngày chỉ vài phút. Hệ thống tự nhắc khi sắp quên.",
  },
  {
    icon: Trophy,
    title: "Đấu & leo BXH",
    desc: "Thử thách bản thân trong Arena, đóng góp để leo BXH.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />

      {/* ── HERO ─────────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <DecorBlobs variant="playful" />
        <div className="relative mx-auto max-w-apple-grid px-md py-section md:px-lg">
          <div className="grid items-center gap-xl lg:grid-cols-[1.1fr_1fr]">
            {/* Copy */}
            <div className="text-center lg:text-left">
              <span className="inline-flex items-center gap-1.5 rounded-apple-pill border border-primary/20 bg-background/80 backdrop-blur px-3 py-1 text-caption-strong text-primary shadow-sm">
                <Sparkles className="size-3.5" />
                Học tiếng Anh — mã nguồn mở
              </span>
              <h1 className="mt-md text-hero-display text-foreground tracking-apple text-balance">
                Học tiếng Anh{" "}
                <span className="bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 bg-clip-text text-transparent">
                  khoa học
                </span>
                ,<br className="hidden sm:inline" />
                vui như chơi game.
              </h1>
              <p className="mx-auto lg:mx-0 mt-md max-w-2xl text-lead text-muted-foreground">
                Chiba English Coach gộp Flashcard Leitner, Đấu trường 1vs1,
                Trò chơi mini và sổ tay cá nhân vào một nền tảng nhẹ, đẹp, và
                miễn phí cho cộng đồng.
              </p>
              <div className="mt-lg flex flex-col items-center lg:items-start lg:flex-row gap-3">
                <Link href="/register">
                  <Button
                    size="lg"
                    className="gap-2 rounded-apple-pill px-6 py-3 h-12 text-button-large bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-600 hover:to-indigo-600 text-white border-0 shadow-lg shadow-indigo-500/25"
                  >
                    Bắt đầu miễn phí <ArrowRight className="size-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button
                    variant="ghost"
                    size="lg"
                    className="rounded-apple-pill px-6 py-3 h-12 text-button-large"
                  >
                    Đăng nhập
                  </Button>
                </Link>
              </div>

              <div className="mt-lg flex flex-wrap justify-center lg:justify-start gap-2">
                <Pill icon={Flame} label="Streak hằng ngày" />
                <Pill icon={Volume2} label="TTS 4 tốc độ" />
                <Pill icon={Headphones} label="Listen mode" />
                <Pill icon={Swords} label="1vs1 ELO" />
                <Pill icon={Spade} label="Hangman" />
                <Pill icon={Star} label="Mở mã" />
              </div>
            </div>

            {/* Hero visual — stacked mocks for parallax feel */}
            <div className="relative hidden lg:block min-h-[480px]">
              <div className="absolute top-0 left-0 z-0 w-[70%] opacity-90 -rotate-3">
                <NotebookMock />
              </div>
              <div className="absolute top-16 right-0 z-10 w-[78%] rotate-2 transition-transform">
                <FlashcardMock />
              </div>
              <div className="absolute -bottom-2 left-1/4 z-20 w-[60%] -rotate-2">
                <StreakMock />
              </div>
            </div>
            {/* Mobile-only single visual */}
            <div className="lg:hidden">
              <FlashcardMock />
            </div>
          </div>
        </div>
      </section>

      {/* ── STATS STRIP ──────────────────────────────────────────────────────── */}
      <section className="border-y border-border bg-secondary/40">
        <div className="mx-auto grid max-w-apple-grid grid-cols-2 sm:grid-cols-4 gap-md px-md py-lg md:px-lg">
          {STATS.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.label}
                className="flex items-center gap-3 rounded-apple-md bg-background/60 backdrop-blur px-3 py-2"
              >
                <div className="grid size-9 place-items-center rounded-apple-md bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow">
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-tagline tracking-apple leading-none">
                    {s.value}
                  </p>
                  <p className="text-fine-print text-muted-foreground leading-none mt-0.5 truncate">
                    {s.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── FEATURE SECTIONS ─────────────────────────────────────────────────── */}
      {FEATURES.map((f, i) => (
        <FeatureSection key={f.eyebrow} feature={f} reversed={i % 2 === 1} />
      ))}

      {/* ── HOW IT WORKS ─────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-secondary">
        <div className="mx-auto max-w-apple-grid px-md py-section md:px-lg">
          <header className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-primary/10 px-3 py-1 text-caption-strong text-primary">
              <Sparkles className="size-3.5" />
              Cách bắt đầu
            </span>
            <h2 className="mt-md text-display-lg tracking-apple">
              4 bước để{" "}
              <span className="bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 bg-clip-text text-transparent">
                bắt đầu hành trình
              </span>
            </h2>
            <p className="mt-md text-body text-muted-foreground">
              Không cần thẻ tín dụng, không cần OTP. Chỉ cần một email.
            </p>
          </header>

          <ol className="mt-xl grid gap-md md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.title}
                  className="relative rounded-apple-lg border border-apple-hairline bg-background p-lg"
                >
                  <span className="absolute -top-3 left-lg grid size-7 place-items-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 text-white text-fine-print font-bold shadow-md">
                    {i + 1}
                  </span>
                  <div className="grid size-11 place-items-center rounded-apple-md bg-gradient-to-br from-sky-100 to-indigo-100 dark:from-sky-500/20 dark:to-indigo-500/20 text-primary">
                    <Icon className="size-5" />
                  </div>
                  <p className="mt-md text-tagline">{step.title}</p>
                  <p className="mt-1 text-body text-muted-foreground">
                    {step.desc}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ── TESTIMONIAL / QUOTE ──────────────────────────────────────────────── */}
      <section className="bg-background">
        <div className="mx-auto max-w-apple-text px-md py-section text-center md:px-lg">
          <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-amber-500/15 px-3 py-1 text-caption-strong text-amber-700 dark:text-amber-300">
            <Heart className="size-3.5 fill-current" />
            Vì sao chúng tôi làm Chiba?
          </span>
          <blockquote className="mt-md text-display-md tracking-apple text-balance">
            “Mọi học sinh đều xứng đáng có một{" "}
            <span className="bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 bg-clip-text text-transparent">
              coach tiếng Anh tốt
            </span>{" "}
            — bất kể bạn ở Hà Nội hay vùng cao Yên Bái.”
          </blockquote>
          <p className="mt-md text-body text-muted-foreground">
            Chiba được xây hoàn toàn bằng mã nguồn mở, lưu cả dữ liệu lẫn UI
            lên GitHub. Bạn có thể self-host, fork, đóng góp, hoặc đơn giản là
            dùng miễn phí và giới thiệu cho bạn bè.
          </p>
        </div>
      </section>

      {/* ── FINAL CTA ────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-foreground text-background">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_30%,rgba(56,189,248,0.3),transparent_45%),radial-gradient(circle_at_80%_70%,rgba(232,121,249,0.3),transparent_45%)]"
        />
        <div className="mx-auto max-w-apple-text px-md py-section text-center md:px-lg">
          <h2 className="text-display-lg tracking-apple">
            Sẵn sàng bắt đầu chưa?
          </h2>
          <p className="mt-md text-lead-airy text-background/80">
            Tạo tài khoản trong 10 giây, học từ đầu tiên trong 30 giây.
          </p>
          <div className="mt-lg flex flex-col sm:flex-row justify-center gap-3">
            <Link href="/register">
              <Button
                size="lg"
                className="rounded-apple-pill bg-background !text-foreground hover:bg-background/90 px-6 py-3 h-12 text-button-large shadow-2xl shadow-sky-500/20"
              >
                Tạo tài khoản miễn phí
              </Button>
            </Link>
            <Link href="/login">
              <Button
                size="lg"
                variant="ghost"
                className="rounded-apple-pill px-6 py-3 h-12 text-button-large text-background hover:bg-background/10"
              >
                Đã có tài khoản, đăng nhập
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto max-w-apple-grid px-md py-6 flex flex-col sm:flex-row items-center gap-2 justify-between text-fine-print text-muted-foreground md:px-lg">
          <p>
            © {new Date().getFullYear()} Chiba English Coach — Open source for
            better English.
          </p>
          <span className="inline-flex items-center gap-1">
            <Heart className="size-3 fill-rose-500 text-rose-500" />
            Made in Vietnam
          </span>
        </div>
      </footer>
    </>
  );
}

// ── Pieces ───────────────────────────────────────────────────────────────────

interface Feature {
  eyebrow: string;
  title: string;
  accent: string;
  description: string;
  bullets: string[];
  cta: { href: string; label: string };
  tone: "sky" | "rose" | "emerald" | "violet" | "amber" | "fuchsia" | "orange";
  Visual: () => React.ReactElement;
  accentBg: string;
}

const TONE_CLASSES: Record<
  Feature["tone"],
  { chip: string; accent: string; cta: string }
> = {
  sky: {
    chip: "from-sky-500 to-indigo-500",
    accent: "from-sky-500 via-indigo-500 to-fuchsia-500",
    cta: "from-sky-500 to-indigo-500 hover:from-sky-600 hover:to-indigo-600 shadow-indigo-500/25",
  },
  violet: {
    chip: "from-violet-500 to-fuchsia-500",
    accent: "from-violet-500 via-fuchsia-500 to-pink-500",
    cta: "from-violet-500 to-fuchsia-500 hover:from-violet-600 hover:to-fuchsia-600 shadow-fuchsia-500/25",
  },
  fuchsia: {
    chip: "from-fuchsia-500 to-pink-500",
    accent: "from-fuchsia-500 via-pink-500 to-rose-500",
    cta: "from-fuchsia-500 to-pink-500 hover:from-fuchsia-600 hover:to-pink-600 shadow-pink-500/25",
  },
  rose: {
    chip: "from-rose-500 to-pink-500",
    accent: "from-rose-500 via-pink-500 to-fuchsia-500",
    cta: "from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 shadow-pink-500/25",
  },
  emerald: {
    chip: "from-emerald-500 to-teal-500",
    accent: "from-emerald-500 via-teal-500 to-cyan-500",
    cta: "from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 shadow-teal-500/25",
  },
  amber: {
    chip: "from-amber-500 to-orange-500",
    accent: "from-amber-500 via-orange-500 to-rose-500",
    cta: "from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-orange-500/25",
  },
  orange: {
    chip: "from-orange-500 to-rose-500",
    accent: "from-orange-500 via-rose-500 to-fuchsia-500",
    cta: "from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 shadow-rose-500/25",
  },
};

function FeatureSection({
  feature,
  reversed,
}: {
  feature: Feature;
  reversed: boolean;
}) {
  const tone = TONE_CLASSES[feature.tone];
  const Visual = feature.Visual;
  const titleParts = feature.title.split(feature.accent);
  return (
    <section
      className={`relative overflow-hidden bg-gradient-to-br ${feature.accentBg}`}
    >
      <div className="mx-auto max-w-apple-grid px-md py-section md:px-lg">
        <div
          className={`grid items-center gap-xl lg:gap-xxl ${
            reversed ? "lg:grid-cols-[1fr_1.1fr]" : "lg:grid-cols-[1.1fr_1fr]"
          }`}
        >
          {/* Copy column */}
          <div className={reversed ? "lg:order-2" : ""}>
            <span
              className={`inline-flex items-center gap-1.5 rounded-apple-pill bg-gradient-to-r ${tone.chip} px-3 py-1 text-caption-strong text-white shadow-md`}
            >
              {feature.eyebrow}
            </span>
            <h2 className="mt-md text-display-lg tracking-apple text-balance">
              {titleParts.length === 2 ? (
                <>
                  {titleParts[0]}
                  <span
                    className={`bg-gradient-to-r ${tone.accent} bg-clip-text text-transparent`}
                  >
                    {feature.accent}
                  </span>
                  {titleParts[1]}
                </>
              ) : (
                feature.title
              )}
            </h2>
            <p className="mt-md text-body text-muted-foreground">
              {feature.description}
            </p>
            <ul className="mt-md space-y-2">
              {feature.bullets.map((b) => (
                <FeatureBullet key={b}>{b}</FeatureBullet>
              ))}
            </ul>
            <div className="mt-lg">
              <Link href={feature.cta.href}>
                <Button
                  size="lg"
                  className={`gap-2 rounded-apple-pill px-5 h-11 text-button-utility bg-gradient-to-r ${tone.cta} text-white border-0 shadow-lg`}
                >
                  {feature.cta.label}
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Visual column */}
          <div className={reversed ? "lg:order-1" : ""}>
            <Visual />
          </div>
        </div>
      </div>
    </section>
  );
}

function Pill({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-apple-pill border border-apple-hairline bg-background/80 backdrop-blur px-3 py-1.5 text-caption text-foreground/80">
      <Icon className="size-3.5 text-primary" />
      {label}
    </span>
  );
}
