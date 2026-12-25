/**
 * Detects popular but statistically underperforming items inside a `CompactBuild`
 * using shrunk win-rate comparison against the champion-role baseline.
 * Pure data-driven helper — zero hardcoded champion or item traps.
 */
import type { CompactBuild } from '../ladder/builds';

export interface SuboptimalItemFlag {
  itemId: number;
  games: number;
  pickRatePct: number;
  shrunkWinRate: number;
  deltaPtsVsBase: number;
}

export function detectSuboptimalPopularItems(
  build: CompactBuild | null | undefined,
  opts: { minItemGames?: number; minPickRatePct?: number; minDropPts?: number; shrinkK?: number } = {},
): SuboptimalItemFlag[] {
  if (!build || !Array.isArray(build.items) || build.n < 30) return [];
  const minGames = opts.minItemGames ?? 25;
  const minPickPct = opts.minPickRatePct ?? 12;
  const minDropPts = opts.minDropPts ?? 2.0;
  const k = opts.shrinkK ?? 40;
  const baseWr = Math.min(0.9, Math.max(0.1, build.w / Math.max(1, build.n)));

  const out: SuboptimalItemFlag[] = [];
  for (const row of build.items) {
    const itemId = row[0];
    const games = row[1];
    const wins = row[2];
    if (!Number.isFinite(games) || !Number.isFinite(wins) || games < minGames) continue;
    const pickRatePct = (games / build.n) * 100;
    if (pickRatePct < minPickPct) continue;
    const shrunkWinRate = (wins + k * baseWr) / (games + k);
    const deltaPtsVsBase = (shrunkWinRate - baseWr) * 100;
    if (deltaPtsVsBase <= -minDropPts) {
      out.push({
        itemId,
        games: Math.round(games),
        pickRatePct: Math.round(pickRatePct * 10) / 10,
        shrunkWinRate: Math.round(shrunkWinRate * 1000) / 1000,
        deltaPtsVsBase: Math.round(deltaPtsVsBase * 10) / 10,
      });
    }
  }
  return out.sort((a, b) => a.deltaPtsVsBase - b.deltaPtsVsBase || b.games - a.games);
}
