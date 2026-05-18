"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DecorBlobs } from "@/components/decor/decor-blobs";
import { useAuth } from "@/stores/auth.store";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageInner />
    </Suspense>
  );
}

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useAuth((s) => s.login);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      await login(form.email.trim(), form.password);
      toast.success("Đăng nhập thành công");
      const next = searchParams.get("next") ?? "/learn";
      router.push(next);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Đăng nhập thất bại";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen grid place-items-center bg-gradient-to-br from-sky-50 via-background to-indigo-50 dark:from-sky-500/10 dark:via-background dark:to-indigo-500/10 px-md py-section overflow-hidden">
      <DecorBlobs variant="cool" />
      <motion.div
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.28, 0, 0.27, 1] }}
        className="w-full max-w-sm rounded-apple-lg border border-apple-hairline bg-background p-lg shadow-sm"
      >
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-button-utility text-muted-foreground hover:text-foreground"
        >
          <span className="grid size-7 place-items-center rounded-apple-sm bg-primary text-primary-foreground">
            <Sparkles className="size-3.5" />
          </span>
          Chiba English
        </Link>
        <h1 className="mt-md text-display-lg tracking-apple">Chào mừng trở lại</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Đăng nhập để tiếp tục hành trình tiếng Anh của bạn.
        </p>

        <form onSubmit={onSubmit} className="mt-lg space-y-md">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              required
              className="h-11"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Mật khẩu</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              minLength={6}
              className="h-11"
              value={form.password}
              onChange={(e) =>
                setForm((f) => ({ ...f, password: e.target.value }))
              }
            />
          </div>

          <Button
            type="submit"
            className="w-full h-11 rounded-apple-pill text-button-large"
            disabled={loading}
          >
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
            <ArrowRight className="size-4" />
          </Button>
        </form>

        <p className="mt-md text-center text-caption text-muted-foreground">
          Chưa có tài khoản?{" "}
          <Link
            href="/register"
            className="text-primary hover:underline underline-offset-4"
          >
            Đăng ký miễn phí
          </Link>
        </p>
      </motion.div>
    </main>
  );
}
