/**
 * Achievement ladder — derived from `contributionPoints`.
 * PRD §4.4 ("Mầm non → Chiến binh → Thông thái" + finer tiers).
 *
 * Pure data: keep this file framework-free so it can be shared with the
 * frontend (copy the table — same logic) for offline-aware UI.
 */

export interface AchievementTier {
  /** Stable identifier (used for icons, telemetry). */
  key: string;
  /** Vietnamese display name. */
  label: string;
  /** Minimum contributionPoints required to enter this tier. */
  minPoints: number;
}

const SEEDLING: AchievementTier = {
  key: "seedling",
  label: "Mầm non",
  minPoints: 0,
};

export const ACHIEVEMENT_TIERS: readonly AchievementTier[] = [
  SEEDLING,
  { key: "learner", label: "Học trò", minPoints: 5 },
  { key: "warrior", label: "Chiến binh", minPoints: 25 },
  { key: "scholar", label: "Học giả", minPoints: 100 },
  { key: "sage", label: "Thông thái", minPoints: 300 },
];

export function resolveAchievement(points: number): AchievementTier {
  for (let i = ACHIEVEMENT_TIERS.length - 1; i >= 0; i--) {
    const tier = ACHIEVEMENT_TIERS[i];
    if (tier && points >= tier.minPoints) return tier;
  }
  return SEEDLING;
}
