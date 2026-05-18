"use client";

import { useState } from "react";
import { ChevronDown, Volume2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useSpeak } from "@/lib/use-speak";
import {
  TTS_RATES,
  usePreferences,
  type TtsRate,
} from "@/stores/preferences.store";

interface SpeakButtonProps {
  text: string;
  /** Visual layout. `inline` = compact icon + caret used in card headers. */
  variant?: "inline" | "lg";
  /** Optional ARIA label override (default: "Phát âm"). */
  ariaLabel?: string;
  className?: string;
}

/**
 * Per-word "speak" button with an inline speed selector (Google Translate style).
 *
 * Layout: `[ 🔊 1× ] [ ▾ ]` — first half plays the text at the saved rate,
 * second half opens a popover with the four rates (0.25× / 0.5× / 1× / 2×).
 * Selecting a rate updates the global preference **and** immediately replays
 * the text at the new speed, so users can compare speeds in one click.
 */
export function SpeakButton({
  text,
  variant = "inline",
  ariaLabel = "Phát âm",
  className,
}: SpeakButtonProps) {
  const { speak } = useSpeak();
  const ttsRate = usePreferences((s) => s.ttsRate);
  const setTtsRate = usePreferences((s) => s.setTtsRate);
  const [open, setOpen] = useState(false);

  const playAt = (rate: TtsRate) => {
    setTtsRate(rate);
    // Allow the store to update before reading rate inside useSpeak.
    requestAnimationFrame(() => {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-US";
      utter.rate = rate;
      if (typeof window !== "undefined") {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
      }
    });
    setOpen(false);
  };

  const sizeMain =
    variant === "lg" ? "h-9 gap-1.5 px-3 text-button-utility" : "h-7 gap-1 px-2 text-fine-print";
  const sizeCaret = variant === "lg" ? "h-9 w-7 px-1" : "h-7 w-5 px-0.5";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-apple-pill bg-muted text-foreground overflow-hidden",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => speak(text)}
        aria-label={ariaLabel}
        className={cn(
          "flex items-center transition-colors hover:bg-muted/60 active:scale-95",
          sizeMain,
        )}
      >
        <Volume2 className={variant === "lg" ? "size-4" : "size-3.5"} />
        <span className="tabular-nums text-fine-print">{ttsRate}×</span>
      </button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <button
              type="button"
              aria-label="Đổi tốc độ phát âm"
              className={cn(
                "flex items-center justify-center border-l border-border/60 transition-colors hover:bg-muted/60 active:scale-95",
                sizeCaret,
              )}
            />
          }
        >
          <ChevronDown className="size-3" />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={6}
          className="w-32 gap-1 p-1"
        >
          {TTS_RATES.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => playAt(rate)}
              className={cn(
                "flex w-full items-center justify-between rounded-apple-md px-3 py-1.5 text-button-utility transition-colors active:scale-95",
                rate === ttsRate
                  ? "bg-primary/10 text-primary"
                  : "hover:bg-muted",
              )}
            >
              <span className="tabular-nums">{rate}×</span>
              {rate === 1 && (
                <span className="text-fine-print text-muted-foreground">
                  thường
                </span>
              )}
              {rate === 0.5 && (
                <span className="text-fine-print text-muted-foreground">
                  chậm
                </span>
              )}
              {rate === 0.25 && (
                <span className="text-fine-print text-muted-foreground">
                  rất chậm
                </span>
              )}
              {rate === 2 && (
                <span className="text-fine-print text-muted-foreground">
                  nhanh
                </span>
              )}
            </button>
          ))}
        </PopoverContent>
      </Popover>
    </span>
  );
}
