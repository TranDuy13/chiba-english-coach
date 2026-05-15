import Link from "next/link";
import { ArrowRight, BookOpen, Layers, NotebookText, Trophy, Sparkles } from "lucide-react";
import { SiteHeader } from "@/components/shell/site-header";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: Layers,
    title: "Flashcard Leitner",
    body: "Thuật toán giãn cách khoa học: từ khó hiện thường xuyên, từ thuộc rồi nghỉ dài hơi.",
  },
  {
    icon: BookOpen,
    title: "Thư viện từ vựng",
    body: "Hàng nghìn từ, cụm, idiom được cộng đồng đóng góp — lọc theo chủ đề & cấp độ.",
  },
  {
    icon: NotebookText,
    title: "Sổ tay cá nhân",
    body: "Lưu lại từ yêu thích, ghi chú riêng, ôn lại bất cứ khi nào bạn rảnh.",
  },
  {
    icon: Trophy,
    title: "BXH Đại sứ",
    body: "Đóng góp từ vựng để leo bảng xếp hạng, lan tỏa kiến thức cho cộng đồng.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden bg-background">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-primary/5 to-transparent" />
        <div className="mx-auto max-w-apple-text px-md py-section text-center md:px-lg">
          <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-primary/10 px-3 py-1 text-caption-strong text-primary">
            <Sparkles className="size-3.5" />
            Học tiếng Anh — mã nguồn mở
          </span>
          <h1 className="mt-md text-hero-display text-foreground tracking-apple text-balance">
            Coach tiếng Anh của bạn,<br />
            <span className="text-primary">khoa học và miễn phí.</span>
          </h1>
          <p className="mx-auto mt-md max-w-2xl text-lead text-muted-foreground">
            Học từ vựng theo Leitner, lưu sổ tay riêng, đóng góp kho học liệu cho
            các em học sinh — tất cả trong một nền tảng nhẹ và đẹp.
          </p>
          <div className="mt-lg flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register">
              <Button size="lg" className="gap-2 rounded-apple-pill px-6 py-3 h-12 text-button-large">
                Bắt đầu học ngay <ArrowRight className="size-4" />
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="ghost" size="lg" className="rounded-apple-pill px-6 py-3 h-12 text-button-large">
                Đã có tài khoản
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Feature tiles */}
      <section className="bg-secondary">
        <div className="mx-auto grid max-w-apple-grid gap-md px-md py-section md:grid-cols-2 md:px-lg lg:grid-cols-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="group rounded-apple-lg border border-apple-hairline bg-background p-lg transition-transform hover:-translate-y-0.5"
              >
                <div className="grid size-10 place-items-center rounded-apple-md bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-md text-tagline text-foreground">{f.title}</h3>
                <p className="mt-2 text-body text-muted-foreground">{f.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA — dark tile */}
      <section className="bg-foreground text-background">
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
                className="rounded-apple-pill bg-background !text-foreground hover:bg-background/90 px-6 py-3 h-12 text-button-large"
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
