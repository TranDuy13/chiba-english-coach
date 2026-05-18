"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Header-level preference toggle.
 *
 * Note: TTS playback speed is *not* here — it lives next to each
 * pronunciation button (`SpeakButton`) so users can tune the speed
 * inline per word, the same way Google Translate exposes its "slow"
 * button on each word card.
 */
export function PreferencesControls() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { theme, setTheme, resolvedTheme } = useTheme();

  if (!mounted) {
    return <div className="hidden sm:flex items-center" style={{ minWidth: 32 }} />;
  }

  const isDark = (theme === "system" ? resolvedTheme : theme) === "dark";

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={isDark ? "Chuyển sáng" : "Chuyển tối"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}
