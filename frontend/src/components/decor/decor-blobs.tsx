"use client";

import { motion } from "framer-motion";

/**
 * Decorative animated gradient blobs to sit behind sections that would
 * otherwise feel too blank. Pure cosmetics — `pointer-events-none` + z-index
 * negative so they never intercept clicks or interfere with layout.
 *
 * Use sparingly: one per section, never inside small cards.
 */
type Variant = "warm" | "cool" | "playful" | "fresh";

interface DecorBlobsProps {
  variant?: Variant;
  className?: string;
}

const VARIANTS: Record<Variant, { a: string; b: string; c: string }> = {
  warm: {
    a: "from-pink-400/40 via-orange-300/40 to-amber-300/40",
    b: "from-fuchsia-400/40 via-rose-300/40 to-pink-300/40",
    c: "from-amber-300/40 via-yellow-200/30 to-pink-200/40",
  },
  cool: {
    a: "from-sky-400/40 via-blue-300/40 to-indigo-300/40",
    b: "from-cyan-400/40 via-sky-300/40 to-violet-300/40",
    c: "from-indigo-300/40 via-blue-200/40 to-cyan-200/40",
  },
  playful: {
    a: "from-emerald-300/40 via-teal-300/40 to-cyan-300/40",
    b: "from-fuchsia-400/40 via-purple-300/40 to-indigo-300/40",
    c: "from-amber-300/40 via-pink-200/40 to-fuchsia-300/40",
  },
  fresh: {
    a: "from-emerald-300/35 via-lime-200/35 to-yellow-200/35",
    b: "from-teal-300/35 via-emerald-200/35 to-sky-200/35",
    c: "from-yellow-200/35 via-emerald-100/35 to-teal-200/35",
  },
};

export function DecorBlobs({ variant = "cool", className = "" }: DecorBlobsProps) {
  const v = VARIANTS[variant];
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className}`}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0.7 }}
        animate={{ scale: [0.9, 1.05, 0.9], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        className={`absolute -top-20 -left-16 size-72 rounded-full blur-3xl bg-gradient-to-br ${v.a}`}
      />
      <motion.div
        initial={{ scale: 1, opacity: 0.7 }}
        animate={{ scale: [1, 0.92, 1.06, 1], opacity: [0.7, 0.9, 1, 0.7] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        className={`absolute top-10 right-0 translate-x-8 size-80 rounded-full blur-3xl bg-gradient-to-br ${v.b}`}
      />
      <motion.div
        initial={{ scale: 1.1, opacity: 0.6 }}
        animate={{ scale: [1.1, 0.95, 1.1], opacity: [0.6, 0.85, 0.6] }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut", delay: 2 }}
        className={`absolute -bottom-24 left-1/3 size-72 rounded-full blur-3xl bg-gradient-to-br ${v.c}`}
      />
    </div>
  );
}
