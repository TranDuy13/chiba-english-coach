/**
 * Group items by calendar day (local timezone).
 *
 * Returns ordered buckets `[{ key, label, items[] }]`, newest day first.
 * `key` is `YYYY-MM-DD` for stable React keys. `label` is a Vietnamese
 * human-friendly label — "Hôm nay", "Hôm qua", or "dd/mm/yyyy".
 */
export interface DayBucket<T> {
  key: string;
  label: string;
  items: T[];
}

function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function diffDays(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00`).getTime();
  const db = new Date(`${b}T00:00:00`).getTime();
  return Math.round((db - da) / 86_400_000);
}

function labelFor(key: string, today: string): string {
  const gap = diffDays(key, today);
  if (gap === 0) return "Hôm nay";
  if (gap === 1) return "Hôm qua";
  if (gap < 7) return `${gap} ngày trước`;
  // Format dd/mm/yyyy in Vietnamese-friendly way.
  const [y, m, d] = key.split("-");
  return `${d}/${m}/${y}`;
}

export function bucketByDay<T>(
  items: T[],
  getDate: (item: T) => string | Date | null | undefined,
): DayBucket<T>[] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const raw = getDate(item);
    if (!raw) continue;
    const d = raw instanceof Date ? raw : new Date(raw);
    if (Number.isNaN(d.getTime())) continue;
    const k = dayKey(d);
    const arr = map.get(k);
    if (arr) arr.push(item);
    else map.set(k, [item]);
  }

  const today = dayKey(new Date());
  return Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([key, items]) => ({
      key,
      label: labelFor(key, today),
      items,
    }));
}
