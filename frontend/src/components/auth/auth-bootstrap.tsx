"use client";

import { useEffect } from "react";
import { useAuth } from "@/stores/auth.store";

/**
 * Mount once at the root to refresh the cached profile against the backend
 * after rehydration. Keeps role + contributionPoints fresh without forcing
 * a full logout when only minor profile data changes.
 */
export function AuthBootstrap() {
  const hydrated = useAuth((s) => s.hydrated);
  const token = useAuth((s) => s.token);
  const refresh = useAuth((s) => s.refresh);

  useEffect(() => {
    if (hydrated && token) {
      refresh();
    }
  }, [hydrated, token, refresh]);

  return null;
}
