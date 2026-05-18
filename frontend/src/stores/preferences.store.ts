"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export const TTS_RATES = [0.25, 0.5, 1, 2] as const;
export type TtsRate = (typeof TTS_RATES)[number];

interface PreferencesState {
  /** Speech-synthesis playback rate applied to every pronunciation. */
  ttsRate: TtsRate;
  /** BCP-47 voice lang code (American English by default). */
  ttsLang: string;
  /** Auto-pronounce when a flashcard front is revealed. */
  autoPronounce: boolean;

  setTtsRate: (rate: TtsRate) => void;
  setTtsLang: (lang: string) => void;
  setAutoPronounce: (v: boolean) => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      ttsRate: 1,
      ttsLang: "en-US",
      autoPronounce: true,
      setTtsRate: (ttsRate) => set({ ttsRate }),
      setTtsLang: (ttsLang) => set({ ttsLang }),
      setAutoPronounce: (autoPronounce) => set({ autoPronounce }),
    }),
    {
      name: "chiba.preferences",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
