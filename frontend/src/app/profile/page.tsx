"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Award, Save, UserCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StreakHeatmap } from "@/components/learn/streak-heatmap";
import { useAuth } from "@/stores/auth.store";
import { userService } from "@/lib/services";
import { ApiError } from "@/lib/api";

export default function ProfilePage() {
  const user = useAuth((s) => s.user);
  const refresh = useAuth((s) => s.refresh);
  const [form, setForm] = useState({
    displayName: "",
    age: "",
    address: "",
    avatarUrl: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        displayName: user.displayName,
        age: user.age?.toString() ?? "",
        address: user.address ?? "",
        avatarUrl: user.avatarUrl ?? "",
      });
    }
  }, [user]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await userService.updateMe({
        displayName: form.displayName.trim(),
        age: form.age ? Number(form.age) : null,
        address: form.address.trim() || null,
        avatarUrl: form.avatarUrl.trim() || null,
      });
      await refresh();
      toast.success("Đã cập nhật hồ sơ");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Cập nhật thất bại");
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-3xl px-md py-lg md:px-lg">
      <motion.header
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="text-display-lg tracking-apple">Hồ sơ của bạn</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Cập nhật thông tin cá nhân và xem thành tích đóng góp.
        </p>
      </motion.header>

      <section className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg flex items-center gap-md flex-wrap">
        <div className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground text-tagline">
          {user.displayName.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-tagline truncate">{user.displayName}</p>
          <p className="text-caption text-muted-foreground truncate">
            {user.email} • Vai trò: {user.role === "admin" ? "Quản trị" : "Học viên"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-2 rounded-apple-pill bg-primary/10 px-3 py-1.5 text-caption-strong text-primary">
            <Award className="size-3.5" />
            {user.contributionPoints} điểm
          </div>
          {user.achievement && (
            <span className="rounded-apple-pill bg-foreground text-background px-3 py-0.5 text-fine-print">
              Danh hiệu: {user.achievement.label}
            </span>
          )}
          <span className="rounded-apple-pill border border-apple-hairline px-3 py-0.5 text-fine-print">
            ELO Đấu trường: <strong className="text-primary">{user.arenaRating}</strong>
            {" "}({user.arenaWins}W·{user.arenaLosses}L·{user.arenaDraws}D)
          </span>
        </div>
      </section>

      <section className="mt-md rounded-apple-lg border border-apple-hairline bg-background p-lg">
        <h2 className="text-tagline">Chuỗi học của bạn</h2>
        <p className="mt-1 text-caption text-muted-foreground">
          26 tuần gần đây — bám sát thói quen mỗi ngày để giữ chuỗi sáng đèn.
        </p>
        <div className="mt-md">
          <StreakHeatmap weeks={26} />
        </div>
      </section>

      <form
        onSubmit={onSubmit}
        className="mt-md space-y-md rounded-apple-lg border border-apple-hairline bg-background p-lg"
      >
        <div className="space-y-1.5">
          <Label htmlFor="displayName">Họ và tên</Label>
          <Input
            id="displayName"
            required
            className="h-11"
            value={form.displayName}
            onChange={(e) =>
              setForm((f) => ({ ...f, displayName: e.target.value }))
            }
          />
        </div>
        <div className="grid gap-md sm:grid-cols-2">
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
              value={form.address}
              onChange={(e) =>
                setForm((f) => ({ ...f, address: e.target.value }))
              }
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="avatarUrl">Avatar URL</Label>
          <Input
            id="avatarUrl"
            className="h-11"
            placeholder="https://..."
            value={form.avatarUrl}
            onChange={(e) =>
              setForm((f) => ({ ...f, avatarUrl: e.target.value }))
            }
          />
        </div>
        <Button
          type="submit"
          className="h-11 rounded-apple-pill text-button-large gap-2"
          disabled={saving}
        >
          {saving ? "Đang lưu..." : "Lưu thay đổi"}
          <Save className="size-4" />
        </Button>
      </form>
    </div>
  );
}
