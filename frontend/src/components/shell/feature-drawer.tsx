"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Compass,
  Flame,
  Gamepad2,
  GraduationCap,
  Headphones,
  Heart,
  Layers,
  NotebookText,
  Search,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  TrendingUp,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useAuth } from "@/stores/auth.store";
import { useStreak } from "@/stores/streak.store";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  tone: string;
  description?: string;
  adminOnly?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const GROUPS: NavGroup[] = [
  {
    title: "Học tập",
    items: [
      {
        href: "/learn",
        label: "Trang chính",
        icon: Sparkles,
        tone: "from-sky-500 to-indigo-500",
        description: "Tóm tắt streak + nhiệm vụ hôm nay",
      },
      {
        href: "/flashcard",
        label: "Flashcard",
        icon: Layers,
        tone: "from-sky-500 to-cyan-500",
        description: "Ôn thẻ theo Leitner · Listen mode",
      },
      {
        href: "/learn/vocabulary",
        label: "Thư viện từ vựng",
        icon: BookOpen,
        tone: "from-rose-500 to-amber-500",
        description: "Tìm + thêm vào deck",
      },
      {
        href: "/notebook",
        label: "Sổ tay",
        icon: NotebookText,
        tone: "from-rose-500 to-pink-500",
        description: "Từ yêu thích + đóng góp của bạn",
      },
      {
        href: "/learn/analytics",
        label: "Tiến độ",
        icon: TrendingUp,
        tone: "from-emerald-500 to-teal-500",
        description: "Biểu đồ ôn + Leitner box",
      },
    ],
  },
  {
    title: "Thử thách",
    items: [
      {
        href: "/learn/exams",
        label: "Đề thi",
        icon: GraduationCap,
        tone: "from-emerald-500 to-teal-500",
        description: "Trắc nghiệm có đếm ngược",
      },
      {
        href: "/arena",
        label: "Đấu trường 1vs1",
        icon: Swords,
        tone: "from-fuchsia-500 to-pink-500",
        description: "Real-time, ELO ranking",
      },
      {
        href: "/arena/history",
        label: "Lịch sử đấu trường",
        icon: Trophy,
        tone: "from-amber-500 to-orange-500",
        description: "Trận đã đấu + BXH ELO",
      },
    ],
  },
  {
    title: "Trò chơi",
    items: [
      {
        href: "/games",
        label: "Tất cả trò chơi",
        icon: Gamepad2,
        tone: "from-violet-500 to-fuchsia-500",
      },
      {
        href: "/games/word-search",
        label: "Tìm từ ô chữ",
        icon: Search,
        tone: "from-violet-500 to-purple-500",
        description: "Tìm từ ẩn trong lưới chữ",
      },
      {
        href: "/games/dictation",
        label: "Chép chính tả",
        icon: Headphones,
        tone: "from-sky-500 to-teal-500",
        description: "Nghe và gõ lại — luyện IELTS",
      },
    ],
  },
  {
    title: "Cộng đồng",
    items: [
      {
        href: "/learn/contribute",
        label: "Đóng góp từ vựng",
        icon: Heart,
        tone: "from-rose-500 to-pink-500",
        description: "Soạn thẻ mới · +1 điểm khi duyệt",
      },
    ],
  },
  {
    title: "Cá nhân",
    items: [
      {
        href: "/profile",
        label: "Hồ sơ của bạn",
        icon: UserRound,
        tone: "from-indigo-500 to-violet-500",
      },
    ],
  },
  {
    title: "Quản trị",
    items: [
      {
        href: "/admin",
        label: "Trang admin",
        icon: ShieldCheck,
        tone: "from-amber-500 to-orange-500",
        adminOnly: true,
      },
    ],
  },
];

/**
 * Floating left-edge "feature menu" button + slide-in panel.
 *
 * Mounted globally on user-facing layouts. Header keeps only the most-used
 * top-level routes — everything else lives in here, neatly grouped by
 * purpose. Closes automatically when the user navigates.
 */
export function FeatureDrawer() {
  const pathname = usePathname();
  const user = useAuth((s) => s.user);
  const streak = useStreak((s) => s.current);
  const [open, setOpen] = useState(false);

  // Auto-close when the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Don't render for logged-out visitors — they're on the landing page.
  if (!user) return null;

  const isAdmin = user.role === "admin";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <button
            type="button"
            aria-label="Mở menu tính năng"
            className="fixed left-3 bottom-6 z-30 flex items-center gap-2 rounded-apple-pill bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 px-4 py-3 text-white shadow-2xl shadow-indigo-500/40 hover:shadow-fuchsia-500/40 active:scale-95 transition group sm:bottom-8 sm:px-5"
          />
        }
      >
        <Compass className="size-5 transition-transform group-hover:rotate-12" />
        <span className="text-button-utility font-semibold whitespace-nowrap hidden sm:inline">
          Tính năng
        </span>
      </SheetTrigger>

      <SheetContent
        side="left"
        className="w-[20rem] sm:w-[22rem] sm:max-w-[22rem] p-0 bg-gradient-to-b from-background via-background to-secondary"
      >
        <SheetHeader className="border-b border-border/60 p-md bg-gradient-to-r from-sky-50 via-background to-fuchsia-50 dark:from-sky-500/10 dark:via-background dark:to-fuchsia-500/10">
          <SheetTitle className="text-lg font-semibold">
            <span className="bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 bg-clip-text text-transparent">
              Tất cả tính năng
            </span>
          </SheetTitle>
          <SheetDescription>
            Chọn nhanh khu vực bạn muốn vào — không phải scroll, không phải tìm.
          </SheetDescription>
          {/* Quick stats row */}
          <div className="mt-2 flex flex-wrap gap-2">
            {streak > 0 && (
              <Pill
                tone="from-amber-400 to-orange-400"
                icon={<Flame className="size-3.5 fill-white" />}
                label={`${streak} ngày`}
              />
            )}
            {user.achievement && (
              <Pill
                tone="from-violet-500 to-fuchsia-500"
                icon={<Trophy className="size-3.5" />}
                label={user.achievement.label}
              />
            )}
            <Pill
              tone="from-sky-500 to-indigo-500"
              icon={<Sparkles className="size-3.5" />}
              label={`${user.contributionPoints} điểm`}
            />
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-md py-md space-y-md">
          {GROUPS.map((group) => {
            const items = group.items.filter((i) => !i.adminOnly || isAdmin);
            if (items.length === 0) return null;
            return (
              <section key={group.title}>
                <h3 className="px-1 text-fine-print font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.title}
                </h3>
                <ul className="mt-2 space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      pathname === item.href ||
                      (item.href !== "/learn" &&
                        item.href !== "/admin" &&
                        pathname.startsWith(item.href));
                    return (
                      <li key={item.href}>
                        <SheetClose
                          render={
                            <Link
                              href={item.href}
                              className={cn(
                                "group/item relative flex items-center gap-3 rounded-apple-md border border-transparent px-2 py-2 transition-all active:scale-[0.99]",
                                active
                                  ? "bg-gradient-to-r from-primary/10 to-transparent border-primary/20"
                                  : "hover:bg-muted/60",
                              )}
                            />
                          }
                        >
                          <span
                            className={cn(
                              "grid size-9 place-items-center rounded-apple-md text-white shadow-md shrink-0",
                              `bg-gradient-to-br ${item.tone}`,
                            )}
                          >
                            <Icon className="size-4" />
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-body-strong text-foreground">
                              {item.label}
                            </span>
                            {item.description && (
                              <span className="block text-fine-print text-muted-foreground truncate">
                                {item.description}
                              </span>
                            )}
                          </span>
                          <ChevronRight className="size-4 text-muted-foreground shrink-0 transition-transform group-hover/item:translate-x-1" />
                        </SheetClose>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        <div className="border-t border-border/60 p-md text-fine-print text-muted-foreground text-center">
          Mẹo: Bấm <kbd className="rounded bg-muted px-1 font-mono">Esc</kbd> để đóng.
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Pill({
  tone,
  icon,
  label,
}: {
  tone: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-apple-pill px-2.5 py-1 text-fine-print font-semibold text-white shadow-sm",
        `bg-gradient-to-r ${tone}`,
      )}
    >
      {icon}
      {label}
    </span>
  );
}
