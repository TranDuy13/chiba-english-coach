"use client";

import { create } from "zustand";
import type { FlashcardDue } from "@/lib/types";

/**
 * Cross-route "study now" handoff.
 *
 * Pages like Notebook build a custom queue (their items) and push it here
 * before navigating to /flashcard. The flashcard page reads the queue on
 * mount, hands it to `StudyMode` as `customQueue`, then immediately clears
 * the store so a refresh/return doesn't replay the same session.
 *
 * Deliberately NOT persisted — the session is in-flight only.
 */
interface StudySessionState {
  queue: FlashcardDue[] | null;
  label: string | null;
  setQueue: (queue: FlashcardDue[], label?: string | null) => void;
  consume: () => { queue: FlashcardDue[] | null; label: string | null };
  clear: () => void;
}

export const useStudySession = create<StudySessionState>((set, get) => ({
  queue: null,
  label: null,
  setQueue: (queue, label = null) => set({ queue, label }),
  consume: () => {
    const snapshot = { queue: get().queue, label: get().label };
    set({ queue: null, label: null });
    return snapshot;
  },
  clear: () => set({ queue: null, label: null }),
}));
