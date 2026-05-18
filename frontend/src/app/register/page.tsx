"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DecorBlobs } from "@/components/decor/decor-blobs";
import { useAuth } from "@/stores/auth.store";
import { ApiError } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const register = useAuth((s) => s.register);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    displayName: "",
    email: "",
    password: "",
    age: "",
    address: "",
  });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      await register({
        displayName: form.displayName.trim(),
        email: form.email.trim(),
        password: form.password,
        age: form.age ? Number(form.age) : undefined,
        address: form.address.trim() || undefined,
      });
      toast.success("Tạo tài khoản thành công");
      router.push("/learn");
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Tạo tài khoản thất bại";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen grid place-items-center bg-gradient-to-br from-rose-50 via-background to-amber-50 dark:from-rose-500/10 dark:via-background dark:to-amber-500/10 px-md py-section overflow-hidden">
      <DecorBlobs variant="warm" />
      <motion.div
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.28, 0, 0.27, 1] }}
        className="w-full max-w-md rounded-apple-lg border border-apple-hairline bg-background p-lg shadow-sm"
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
        <h1 className="mt-md text-display-lg tracking-apple">Tham gia cùng chúng tôi</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Miễn phí — chỉ cần một email để bắt đầu.
        </p>

        <form onSubmit={onSubmit} className="mt-lg space-y-md">
          <div className="space-y-1.5">
            <Label htmlFor="displayName">Họ và tên</Label>
            <Input
              id="displayName"
              required
              minLength={2}
              className="h-11"
              value={form.displayName}
              onChange={(e) =>
                setForm((f) => ({ ...f, displayName: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              className="h-11"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Mật khẩu (tối thiểu 6 ký tự)</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              className="h-11"
              value={form.password}
              onChange={(e) =>
                setForm((f) => ({ ...f, password: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-md">
            <div className="space-y-1.5">
              <Label htmlFor="age">Tuổi</Label>
              <Input
                id="age"
                type="number"
                min={4}
                max={120}
                className="h-11"
                value={form.age}
                onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="address">Địa chỉ</Label>
              <Input
                id="address"
                className="h-11"
                placeholder="Hà Nội, Việt Nam"
                value={form.address}
                onChange={(e) =>
                  setForm((f) => ({ ...f, address: e.target.value }))
                }
              />
            </div>
          </div>

          <Button
            type="submit"
            className="w-full h-11 rounded-apple-pill text-button-large"
            disabled={loading}
          >
            {loading ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
            <ArrowRight className="size-4" />
          </Button>
        </form>

        <p className="mt-md text-center text-caption text-muted-foreground">
          Đã có tài khoản?{" "}
          <Link
            href="/login"
            className="text-primary hover:underline underline-offset-4"
          >
            Đăng nhập
          </Link>
        </p>
      </motion.div>
    </main>
  );
}
