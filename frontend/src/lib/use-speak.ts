"use client";

import { useCallback } from "react";
import { usePreferences } from "@/stores/preferences.store";

/**
 * Pronounce a piece of text via the browser's SpeechSynthesis API,
 * honoring the user-selected playback rate and language.
 *
 * Returns a stable `speak(text)` callback plus the current rate so callers
 * can render a speed pill next to the play button if they want.
 */
export function useSpeak(): {
  speak: (text: string) => void;
  rate: number;
} {
  const rate = usePreferences((s) => s.ttsRate);
  const lang = usePreferences((s) => s.ttsLang);

  const speak = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !text.trim()) return;
      if (typeof window.speechSynthesis === "undefined") return;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.rate = rate;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    },
    [rate, lang],
  );

  return { speak, rate };
}
