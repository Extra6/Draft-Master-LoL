import { RosterPlayer, RiotRegion } from './types';
import { applyExternalStatsToPlayer, ChampionRef } from './externalImport';
import type { OpggProfileResult } from '../services/riotClient';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Aplica un perfil de op.gg al jugador: campeones (no verificados) y rango/récord como nota informativa. */
export function applyOpggProfileToPlayer(
  player: RosterPlayer,
  profile: OpggProfileResult,
  champions: ChampionRef[],
  nowIso: string
): { player: RosterPlayer; imported: number; unknown: string[] } {
  const byName = new Map<string, ChampionRef>();
  for (const c of champions) {
    byName.set(norm(c.name), c);
    byName.set(norm(c.id), c);
  }
  const unknown: string[] = [];
  const rows = [];
  for (const c of profile.champions) {
    const ref = byName.get(norm(c.championName));
    if (!ref) {
      unknown.push(c.championName);
      continue;
    }
    if (c.games <= 0 || c.wins + c.losses !== c.games) continue;
    rows.push({ championId: ref.id, games: c.games, wins: c.wins, losses: c.losses, kda: null });
  }
  const applied = rows.length ? applyExternalStatsToPlayer(player, rows, 'op.gg', nowIso) : player;
  return { player: applied, imported: rows.length, unknown };
}

export function describeOpggRank(profile: OpggProfileResult): string {
  if (!profile.rank) return 'sin rango publicado';
  const r = profile.rank;
  const rec = r.wins !== null && r.losses !== null ? ` · ${r.wins}W-${r.losses}L` : '';
  return `${r.label}${r.lp !== null ? ` (${r.lp} LP)` : ''}${rec}`;
}

export type { RiotRegion };
