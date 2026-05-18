"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, type LucideIcon } from "lucide-react";

import { DecorBlobs } from "@/components/decor/decor-blobs";

export type HeroTone =
  | "sky"
  | "rose"
  | "emerald"
  | "violet"
  | "amber"
  | "fuchsia";

interface PageHeroProps {
  /** Vietnamese label inside the gradient chip. */
  eyebrow: string;
  /** Page title — supports a colored span via `accent`. */
  title: string;
  /** Optional accent slice of the title that becomes gradient text. */
  accent?: string;
  /** Optional description below the title. */
  description?: string;
  /** Icon shown inside the chip. */
  icon?: LucideIcon;
  /** Color tone — drives the chip + accent text gradient. */
  tone?: HeroTone;
  /** Optional `← Back` link rendered just above the chip. */
  backTo?: { href: string; label: string };
  /** Right-side controls (buttons, dialogs). */
  actions?: React.ReactNode;
  /** Decorative animated blobs behind the hero. */
  decor?: boolean;
  /** Decor variant — see DecorBlobs. */
  decorVariant?: "warm" | "cool" | "playful" | "fresh";
  /** Extra content (e.g. tabs, sub-chips) rendered below the description. */
  meta?: React.ReactNode;
}

const TONES: Record<HeroTone, { chip: string; text: string; shadow: string }> =
  {
    sky: {
      chip: "from-sky-500 to-indigo-500",
      text: "from-sky-500 via-indigo-500 to-fuchsia-500",
      shadow: "shadow-indigo-500/25",
    },
    rose: {
      chip: "from-rose-500 to-pink-500",
      text: "from-rose-500 via-pink-500 to-fuchsia-500",
      shadow: "shadow-pink-500/25",
    },
    emerald: {
      chip: "from-emerald-500 to-teal-500",
      text: "from-emerald-500 via-teal-500 to-cyan-500",
      shadow: "shadow-teal-500/25",
    },
    violet: {
      chip: "from-violet-500 to-fuchsia-500",
      text: "from-violet-500 via-fuchsia-500 to-pink-500",
      shadow: "shadow-fuchsia-500/25",
    },
    amber: {
      chip: "from-amber-500 to-orange-500",
      text: "from-amber-500 via-orange-500 to-rose-500",
      shadow: "shadow-orange-500/25",
    },
    fuchsia: {
      chip: "from-fuchsia-500 to-purple-500",
      text: "from-fuchsia-500 via-purple-500 to-indigo-500",
      shadow: "shadow-fuchsia-500/25",
    },
  };

/**
 * Standardised hero block for every authenticated content page.
 *
 * Goals:
 * - Consistent gradient eyebrow chip + bold title across the app.
 * - Optional back link (eg. game subpages → `/games`).
 * - Optional right-side actions (CTA buttons) without breaking on narrow widths.
 * - Optional animated blobs behind the section for visual lift.
 */
export function PageHero({
  eyebrow,
  title,
  accent,
  description,
  icon: Icon,
  tone = "sky",
  backTo,
  actions,
  decor = true,
  decorVariant = "cool",
  meta,
}: PageHeroProps) {
  const t = TONES[tone];

  // Try to split the title so `accent` becomes a gradient slice.
  let titleNode: React.ReactNode = title;
  if (accent && title.includes(accent)) {
    const [before, after] = title.split(accent);
    titleNode = (
      <>
        {before}
        <span
          className={`bg-gradient-to-r ${t.text} bg-clip-text text-transparent`}
        >
          {accent}
        </span>
        {after}
      </>
    );
  }

  return (
    <section className="relative overflow-hidden">
      {decor && <DecorBlobs variant={decorVariant} className="opacity-50" />}
      <motion.div
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="relative flex items-end justify-between gap-md flex-wrap"
      >
        <div className="min-w-0 flex-1">
          {backTo && (
            <Link
              href={backTo.href}
              className="inline-flex items-center gap-1 text-caption text-muted-foreground hover:text-foreground transition-colors active:scale-95"
            >
              <ArrowLeft className="size-3.5" />
              {backTo.label}
            </Link>
          )}
          <div className={backTo ? "mt-1" : ""}>
            <span
              className={`inline-flex items-center gap-1.5 rounded-apple-pill bg-gradient-to-r ${t.chip} px-3 py-1 text-caption-strong text-white shadow-md ${t.shadow} whitespace-nowrap`}
            >
              {Icon && <Icon className="size-3.5" />}
              {eyebrow}
            </span>
          </div>
          <h1 className="mt-md text-display-lg tracking-apple">{titleNode}</h1>
          {description && (
            <p className="mt-1 text-body text-muted-foreground max-w-2xl">
              {description}
            </p>
          )}
          {meta && <div className="mt-md">{meta}</div>}
        </div>
      </motion.div>
      {actions && (
        <div className="flex mt-2 items-center gap-2 flex-wrap shrink-0">
          {actions}
        </div>
      )}
    </section>
  );
}
