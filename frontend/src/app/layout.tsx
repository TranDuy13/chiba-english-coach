import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { AuthBootstrap } from "@/components/auth/auth-bootstrap";
import { cn } from "@/lib/utils";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-sans",
  display: "swap",
});

const interDisplay = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Chiba English Coach — Học tiếng Anh thông minh",
  description:
    "Nền tảng học tiếng Anh mã nguồn mở: flashcard theo thuật toán Leitner, sổ tay cá nhân, cộng đồng đóng góp từ vựng.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={cn("font-sans", inter.variable, interDisplay.variable)}
    >
      <body className="bg-background text-foreground antialiased min-h-screen">
        <AuthBootstrap />
        {children}
        <Toaster richColors closeButton />
      </body>
    </html>
  );
}
