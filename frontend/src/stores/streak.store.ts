"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

/**
 * Daily learning streak — Duolingo-style.
 *
 * `bump()` is called every time the learner reviews at least one card or
 * submits an exam. It uses the calendar day in the user's local timezone
 * to decide whether to extend, hold, or reset the streak.
 */
interface StreakState {
  /** Consecutive days with at least one review. */
  current: number;
  /** Highest streak ever reached. */
  longest: number;
  /** ISO date string (YYYY-MM-DD) of the last counted day, or null. */
  lastDay: string | null;

  bump: () => void;
  reset: () => void;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function diffDays(a: string, b: string): number {
  const da = new Date(a + "T00:00:00Z").getTime();
  const db = new Date(b + "T00:00:00Z").getTime();
  return Math.round((db - da) / 86_400_000);
}

export const useStreak = create<StreakState>()(
  persist(
    (set, get) => ({
      current: 0,
      longest: 0,
      lastDay: null,

      bump: () => {
        const today = todayKey();
        const { lastDay, current, longest } = get();
        if (lastDay === today) return; // already counted today
        let next = 1;
        if (lastDay) {
          const gap = diffDays(lastDay, today);
          // Day-after-last: continue streak. Two+ days gap → reset to 1.
          if (gap === 1) next = current + 1;
        }
        set({
          current: next,
          longest: Math.max(longest, next),
          lastDay: today,
        });
      },

      reset: () => set({ current: 0, lastDay: null }),
    }),
    {
      name: "chiba.streak",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
