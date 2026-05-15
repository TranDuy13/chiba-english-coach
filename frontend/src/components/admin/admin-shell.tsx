"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  BookOpen,
  Users,
  LayoutDashboard,
  ShieldCheck,
  Flag,
  GraduationCap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/stores/auth.store";

const NAV = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/admin/vocabulary", label: "Từ vựng", icon: BookOpen },
  { href: "/admin/exams", label: "Bài thi", icon: GraduationCap },
  { href: "/admin/reports", label: "Báo cáo", icon: Flag },
  { href: "/admin/users", label: "Người dùng", icon: Users },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const hydrated = useAuth((s) => s.hydrated);
  const logout = useAuth((s) => s.logout);

  // Hard guard on the client too — middleware blocks by cookie, this enforces role.
  useEffect(() => {
    if (hydrated && user && user.role !== "admin") {
      router.replace("/learn");
    }
  }, [hydrated, user, router]);

  if (!hydrated) return null;
  if (user && user.role !== "admin") return null;

  return (
    <div className="min-h-screen bg-secondary">
      <motion.header
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl"
      >
        <div className="mx-auto flex h-14 w-full max-w-apple-grid items-center gap-4 px-md md:px-lg">
          <Link href="/admin" className="flex items-center gap-2 text-body-strong">
            <span className="grid size-8 place-items-center rounded-apple-md bg-foreground text-background">
              <ShieldCheck className="size-4" />
            </span>
            Trang quản trị
          </Link>
          <nav className="hidden md:flex items-center gap-1 ml-4">
            {NAV.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/admin" && pathname.startsWith(item.href));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-1.5 rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95",
                    active
                      ? "bg-foreground/10 text-foreground"
                      : "text-foreground/60 hover:bg-muted",
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/learn">
              <Button variant="outline" size="sm">
                Thoát chế độ admin
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={() => { logout(); router.push("/"); }}>
              Đăng xuất
            </Button>
          </div>
        </div>
      </motion.header>
      <main className="mx-auto max-w-apple-grid px-md py-lg md:px-lg">{children}</main>
    </div>
  );
}
