"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  BookOpen,
  Layers,
  NotebookText,
  LogOut,
  Sparkles,
  ShieldCheck,
  GraduationCap,
  TrendingUp,
  Swords,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/stores/auth.store";

const NAV_USER = [
  { href: "/learn", label: "Trang chính", icon: Sparkles },
  { href: "/learn/vocabulary", label: "Từ vựng", icon: BookOpen },
  { href: "/flashcard", label: "Flashcard", icon: Layers },
  { href: "/learn/exams", label: "Bài thi", icon: GraduationCap },
  { href: "/arena", label: "Đấu trường", icon: Swords },
  { href: "/notebook", label: "Sổ tay", icon: NotebookText },
  { href: "/learn/analytics", label: "Tiến độ", icon: TrendingUp },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);

  const onLogout = () => {
    logout();
    router.push("/");
  };

  return (
    <motion.header
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.28, 0, 0.27, 1] }}
      className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl"
    >
      <div className="mx-auto flex h-14 w-full max-w-apple-grid items-center gap-4 px-md md:px-lg">
        <Link
          href={user ? "/learn" : "/"}
          className="flex items-center gap-2 text-body-strong active:scale-95 transition-transform"
        >
          <span className="grid size-8 place-items-center rounded-apple-md bg-primary text-primary-foreground">
            <Sparkles className="size-4" />
          </span>
          <span className="hidden sm:inline">Chiba English</span>
        </Link>

        {user && (
          <nav className="hidden md:flex items-center gap-1 ml-4">
            {NAV_USER.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/learn" && pathname.startsWith(item.href));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-1.5 rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-foreground/70 hover:bg-muted",
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        <div className="ml-auto flex items-center gap-2">
          {user?.role === "admin" && (
            <Link href="/admin/vocabulary">
              <Button variant="outline" size="sm" className="gap-1.5">
                <ShieldCheck className="size-3.5" />
                Quản trị
              </Button>
            </Link>
          )}
          {user ? (
            <>
              <Link
                href="/profile"
                className="hidden sm:flex items-center gap-2 rounded-apple-pill bg-muted px-3 py-1.5 text-button-utility hover:bg-muted/70 active:scale-95"
              >
                <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground text-xs font-semibold">
                  {user.displayName.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[8rem] truncate">{user.displayName}</span>
                {user.achievement && (
                  <span className="hidden md:inline rounded-apple-pill bg-primary/10 px-2 py-0.5 text-fine-print text-primary">
                    {user.achievement.label}
                  </span>
                )}
              </Link>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Đăng xuất"
                onClick={onLogout}
              >
                <LogOut className="size-4" />
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">Đăng nhập</Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Đăng ký miễn phí</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </motion.header>
  );
}
