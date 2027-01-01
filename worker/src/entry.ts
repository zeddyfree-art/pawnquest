// What the leaderboard stores per player. Shared by the worker and the game.
export const CLASSES = ['squire', 'apprentice', 'ranger', 'bard'] as const;

export interface Entry {
  name: string;
  cls: (typeof CLASSES)[number];
  rating: number;
  peak: number;
  wins: number;
  draws: number;
  losses: number;
}
export interface RankedEntry extends Entry {
  id: string;
}

const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/** A clean entry, or null when anything in it is not as the game sends it. */
export function parseEntry(v: unknown): Entry | null {
  if (!v || typeof v !== 'object') return null;
  const e = v as Record<string, unknown>;
  if (typeof e.name !== 'string' || !CLASSES.includes(e.cls as Entry['cls'])) return null;
  // No control, direction or invisible characters; as long as the game allows.
  const name = [...e.name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim()].slice(0, 16).join('');
  if (!name || !int(e.rating, 400, 3000) || !int(e.peak, 400, 3000)) return null;
  if (!int(e.wins, 0, 1e6) || !int(e.draws, 0, 1e6) || !int(e.losses, 0, 1e6)) return null;
  return { name, cls: e.cls as Entry['cls'], rating: e.rating, peak: Math.max(e.peak, e.rating), wins: e.wins, draws: e.draws, losses: e.losses };
}
