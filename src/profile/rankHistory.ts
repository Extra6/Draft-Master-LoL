/**
 * Historial de LP. Riot no entrega series de LP: se guardan capturas del rango cada vez que se consulta el perfil
 * (solo si cambió), así el gráfico crece con el uso. Es honesto: muestra "desde que seguís este perfil".
 */
import type { RiotRankedEntry } from '../teamPrep/types';

export interface RankSnap { ts: number; queue: 'SOLO' | 'FLEX'; tier: string; rank: string; lp: number; wins: number; losses: number }
const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
const DIVS: Record<string, number> = { IV: 0, III: 1, II: 2, I: 3 };

/** Escala continua: cada división = 100 LP (Master+ sigue sumando LP sobre la base de Master). */
export function rankValue(tier: string, rank: string, lp: number): number {
  const t = Math.max(0, TIERS.indexOf(tier.toUpperCase()));
  return t >= 7 ? 2800 + (t - 7) * 0 + lp : t * 400 + (DIVS[rank] ?? 0) * 100 + lp;
}
export function rankLabel(tier: string, rank: string, lp: number): string { return TIERS.indexOf(tier.toUpperCase()) >= 7 ? `${tier} ${lp} LP` : `${tier} ${rank} · ${lp} LP`; }
export const winRateOf = (e: { wins: number; losses: number }) => (e.wins + e.losses ? e.wins / (e.wins + e.losses) : 0);

const KEY = (puuid: string) => `dm_rank_hist_v1_${puuid}`;
const CAP = 400;
interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }
const def = (): Store | null => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } };

export function loadRankHistory(puuid: string, store: Store | null = def()): RankSnap[] {
  try { const raw = store?.getItem(KEY(puuid)); const a = raw ? JSON.parse(raw) : []; return Array.isArray(a) ? a : []; } catch { return []; }
}
/** Agrega una captura por cola solo si cambió respecto de la última (LP, división o partidas jugadas). */
export function recordRank(puuid: string, entries: { solo: RiotRankedEntry | null; flex: RiotRankedEntry | null }, now = Date.now(), store: Store | null = def()): RankSnap[] {
  const hist = loadRankHistory(puuid, store); let changed = false;
  for (const [queue, e] of [['SOLO', entries.solo], ['FLEX', entries.flex]] as const) {
    if (!e) continue;
    const last = [...hist].reverse().find((s) => s.queue === queue);
    if (last && last.tier === e.tier && last.rank === e.rank && last.lp === e.leaguePoints && last.wins === e.wins && last.losses === e.losses) continue;
    hist.push({ ts: now, queue, tier: e.tier, rank: e.rank, lp: e.leaguePoints, wins: e.wins, losses: e.losses }); changed = true;
  }
  const out = hist.slice(-CAP);
  if (changed) { try { store?.setItem(KEY(puuid), JSON.stringify(out)); } catch { /* sin almacenamiento */ } }
  return out;
}
