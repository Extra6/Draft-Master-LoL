import type { DraftState, Role } from '../types';
import { resolveDraftmasterChampionId } from './championNumericKeys';

const ROLE_ORDER: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export interface ImportedMatchDraftSide {
  picks: Array<{ role: Role | null; championKey: number; championName: string }>;
  bans: number[];
  win: boolean | null;
}
export interface ImportedMatchDraft { matchId: string; patch: string | null; queueId: number | null; durationSec: number | null; blue: ImportedMatchDraftSide; red: ImportedMatchDraftSide }

/** El prefijo del ID de partida (LA2_123…) coincide con el código de plataforma que usa la API. */
export function regionFromMatchId(matchId: string): string | null {
  const m = /^([A-Z0-9]{2,8})_\d{1,20}$/.exec(matchId.trim().toUpperCase());
  return m ? m[1] : null;
}

/** Acepta "LA2_1234567890" o un enlace/texto que lo contenga. */
export function extractMatchId(input: string): string | null {
  const m = /\b([A-Za-z0-9]{2,8})[_-](\d{6,20})\b/.exec(String(input ?? ''));
  return m ? `${m[1].toUpperCase()}_${m[2]}` : null;
}

function sidePicks(side: ImportedMatchDraftSide) {
  const resolve = (p: { championKey: number; championName: string }) => resolveDraftmasterChampionId({ numericKey: p.championKey, riotChampionName: p.championName });
  const slots: Array<string | null> = ROLE_ORDER.map(() => null);
  const unplaced: string[] = [];
  for (const p of side.picks) {
    const id = resolve(p);
    if (!id) continue;
    const idx = p.role ? ROLE_ORDER.indexOf(p.role) : -1;
    if (idx >= 0 && !slots[idx]) slots[idx] = id; else unplaced.push(id);
  }
  for (const id of unplaced) { const i = slots.indexOf(null); if (i >= 0) slots[i] = id; }
  return slots.map((championId, i) => ({ championId, role: ROLE_ORDER[i], isAssigned: championId != null }));
}

/** Draft de una partida real → tablero libre (modo Constructor) listo para analizar. */
export function matchDraftToDraftState(md: ImportedMatchDraft, playerSide: 'BLUE' | 'RED' = 'BLUE'): DraftState {
  const bans = (side: ImportedMatchDraftSide) => ROLE_ORDER.map((_, i) => {
    const key = side.bans[i];
    return key != null && key > 0 ? resolveDraftmasterChampionId({ numericKey: key }) ?? '' : '';
  });
  return { bluePicks: sidePicks(md.blue), redPicks: sidePicks(md.red), blueBans: bans(md.blue), redBans: bans(md.red), turnIndex: 0, playerSide };
}
