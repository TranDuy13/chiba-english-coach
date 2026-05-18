"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ChevronRight,
  Flame,
  Gamepad2,
  Layers,
  LogOut,
  NotebookText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/stores/auth.store";
import { useStreak } from "@/stores/streak.store";
import { PreferencesControls } from "@/components/shell/preferences-controls";

// Trimmed primary nav: 4 most-used routes. Everything else lives in the
// floating <FeatureDrawer> so the bar stays uncluttered.
const NAV_USER = [
  { href: "/learn", label: "Trang chính", icon: Sparkles },
  { href: "/flashcard", label: "Flashcard", icon: Layers },
  { href: "/games", label: "Trò chơi", icon: Gamepad2 },
  { href: "/notebook", label: "Sổ tay", icon: NotebookText },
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
      className="sticky top-0 z-40 bg-background/70 backdrop-blur-xl backdrop-saturate-150"
    >
      {/* Soft tinted line + gradient backdrop to lift the bar off the page */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-sky-50/60 via-background/60 to-fuchsia-50/60 dark:from-sky-500/5 dark:via-background/60 dark:to-fuchsia-500/5" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />

      <div className="mx-auto flex h-16 w-full max-w-apple-grid items-center gap-3 px-md md:px-lg">
        {/* ── Logo ───────────────────────────────────────────────────────── */}
        <Link
          href={user ? "/learn" : "/"}
          className="group flex items-center gap-2.5 text-body-strong active:scale-95 transition-transform shrink-0"
        >
          <span className="relative grid size-9 place-items-center rounded-apple-md bg-gradient-to-br from-sky-500 via-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/30">
            <Sparkles className="size-4.5" strokeWidth={2.4} />
            <span className="pointer-events-none absolute inset-0 rounded-apple-md bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
          </span>
          <span className="hidden md:inline whitespace-nowrap">
            <span className="bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 bg-clip-text text-transparent">
              Chiba English
            </span>
          </span>
        </Link>

        {/* ── Primary nav ────────────────────────────────────────────────── */}
        {user && (
          <nav
            className="hidden lg:flex flex-1 items-center gap-0.5 overflow-x-auto scrollbar-none"
            style={{ scrollbarWidth: "none" }}
          >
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
                    "group relative flex items-center gap-1.5 rounded-apple-pill px-3 py-1.5 text-fine-print font-medium whitespace-nowrap transition-all active:scale-95",
                    active
                      ? "bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-md shadow-indigo-500/25"
                      : "text-foreground/70 hover:text-foreground hover:bg-foreground/5",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        {/* ── Right zone: tools + user ──────────────────────────────────── */}
        <div className="ml-auto flex items-center gap-1.5">
          {user && <StreakChip />}
          <PreferencesControls />

          {user?.role === "admin" && (
            <>
              <span className="hidden md:inline-block h-6 w-px bg-border/60" />
              <Link href="/admin/vocabulary" className="shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 border-amber-500/40 bg-amber-50/60 text-amber-700 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30 whitespace-nowrap"
                >
                  <ShieldCheck className="size-3.5" />
                  Quản trị
                </Button>
              </Link>
            </>
          )}

          {user ? (
            <>
              <span className="hidden md:inline-block h-6 w-px bg-border/60" />
              <Link
                href="/profile"
                className="hidden sm:flex items-center gap-2 rounded-apple-pill border border-apple-hairline bg-background/80 backdrop-blur pl-1 pr-3 py-1 text-button-utility hover:bg-muted active:scale-95 transition shrink-0"
              >
                <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 text-white text-xs font-semibold shrink-0 shadow">
                  {user.displayName.charAt(0).toUpperCase()}
                </span>
                <span className="hidden xl:inline max-w-[7rem] truncate font-medium">
                  {user.displayName}
                </span>
                {user.achievement && (
                  <span className="hidden xl:inline rounded-apple-pill bg-gradient-to-r from-violet-500/15 to-fuchsia-500/15 px-2 py-0.5 text-fine-print font-semibold text-violet-700 dark:text-violet-300 whitespace-nowrap">
                    {user.achievement.label}
                  </span>
                )}
              </Link>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Đăng xuất"
                onClick={onLogout}
                title="Đăng xuất"
              >
                <LogOut className="size-4" />
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Đăng nhập
                </Button>
              </Link>
              <Link href="/register">
                <Button
                  size="sm"
                  className="bg-gradient-to-r from-sky-500 to-indigo-500 text-white hover:from-sky-600 hover:to-indigo-600 border-0 shadow-md shadow-indigo-500/25"
                >
                  Đăng ký miễn phí
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile/tablet nav — chip strip that scrolls horizontally */}
      {user && (
        <div className="lg:hidden border-t border-border/40 overflow-x-auto scrollbar-none" style={{ scrollbarWidth: "none" }}>
          <div className="mx-auto flex w-max max-w-apple-grid items-center gap-1 px-md py-2 md:px-lg">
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
                    "flex items-center gap-1.5 rounded-apple-pill px-2.5 py-1 text-fine-print font-medium whitespace-nowrap transition-colors active:scale-95",
                    active
                      ? "bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-sm"
                      : "text-foreground/70 hover:bg-foreground/5",
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </Link>
              );
            })}
            <ChevronRight className="size-3.5 text-muted-foreground shrink-0 mr-2" />
          </div>
        </div>
      )}
    </motion.header>
  );
}

function StreakChip() {
  const current = useStreak((s) => s.current);
  if (current <= 0) return null;
  return (
    <span
      title={`Chuỗi ${current} ngày liên tiếp`}
      className="hidden sm:inline-flex items-center gap-1 rounded-apple-pill bg-gradient-to-r from-amber-400 to-orange-400 px-2.5 py-1 text-fine-print font-semibold text-white shadow-md shadow-orange-500/25 whitespace-nowrap"
    >
      <Flame className="size-3.5 fill-white" />
      {current}
    </span>
  );
}
