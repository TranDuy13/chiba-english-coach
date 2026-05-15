"use client";

import { useEffect, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { userService } from "@/lib/services";
import { ApiError } from "@/lib/api";
import type { PublicUser } from "@/lib/types";

export default function AdminUsersPage() {
  const [items, setItems] = useState<PublicUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [search, setSearch] = useState("");
  const [pending, startTransition] = useTransition();

  const load = (opts?: { reset?: boolean }) => {
    const targetPage = opts?.reset ? 1 : page;
    startTransition(async () => {
      try {
        const res = await userService.adminGetPage({
          page: targetPage,
          limit,
          search: search || undefined,
          sortBy: "created",
          sortOrder: "DESC",
        });
        setItems(res.items);
        setTotal(res.total);
        if (opts?.reset) setPage(1);
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không tải được");
      }
    });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <>
      <header>
        <h1 className="text-display-lg tracking-apple">Người dùng</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Danh sách tài khoản đã đăng ký.
        </p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          load({ reset: true });
        }}
        className="mt-lg flex gap-2"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo email hoặc tên..."
            className="h-10 pl-9"
          />
        </div>
        <Button type="submit">Tìm</Button>
      </form>

      <section className="mt-md rounded-apple-lg border border-apple-hairline bg-background overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tên</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Vai trò</TableHead>
              <TableHead>Tuổi</TableHead>
              <TableHead>Địa chỉ</TableHead>
              <TableHead className="text-right">Điểm</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-md">
                  {pending ? "Đang tải..." : "Không có dữ liệu"}
                </TableCell>
              </TableRow>
            )}
            {items.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.displayName}</TableCell>
                <TableCell className="text-muted-foreground">{u.email}</TableCell>
                <TableCell>
                  <span
                    className={`rounded-apple-pill px-2 py-0.5 text-fine-print ${
                      u.role === "admin"
                        ? "bg-foreground text-background"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {u.role}
                  </span>
                </TableCell>
                <TableCell>{u.age ?? "—"}</TableCell>
                <TableCell className="max-w-[200px] truncate">
                  {u.address ?? "—"}
                </TableCell>
                <TableCell className="text-right font-medium text-primary">
                  {u.contributionPoints}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <footer className="mt-md flex items-center justify-end gap-2">
        <Button
          variant="outline"
          disabled={page <= 1 || pending}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Trước
        </Button>
        <span className="text-caption text-muted-foreground">
          Trang {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          disabled={page >= totalPages || pending}
          onClick={() => setPage((p) => p + 1)}
        >
          Sau
        </Button>
      </footer>
    </>
  );
}
