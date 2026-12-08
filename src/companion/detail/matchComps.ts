/** Draft y composiciones de la partida: clases, balance de daño real, frontline y matchup de línea (datos Master+). */
import type { Role } from '../../types';
import { calculateLaneValue } from '../../utils/laneValueEngine';
import { getLadderBuild } from '../../builds/ladderBuilds';
import { classifyItem } from '../../builds/buildAdvisor';
import type { ItemInfo } from '../../builds/itemCatalog';
import type { MatchDetail, MatchDetailPlayer } from '../matchDetailTypes';
import { champTags } from './champInfo';

export const ROLE_MAP: Record<string, Role> = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MID', BOTTOM: 'ADC', UTILITY: 'SUPPORT' };

export interface TeamComp {
  teamId: 100 | 200; classes: Record<string, number>; physPct: number; magicPct: number; truePct: number;
  /** Cantidad de tanques (tag Tank). */ frontline: number;
}
export function analyzeTeams(d: MatchDetail): TeamComp[] {
  return ([100, 200] as const).map((teamId) => {
    const ps = d.players.filter((p) => p.teamId === teamId);
    const classes: Record<string, number> = {};
    for (const p of ps) { const t = champTags(p)[0]; if (t) classes[t] = (classes[t] ?? 0) + 1; }
    const phys = ps.reduce((a, p) => a + p.damagePhysical, 0); const mag = ps.reduce((a, p) => a + p.damageMagic, 0); const tr = ps.reduce((a, p) => a + p.damageTrue, 0);
    const tot = Math.max(1, phys + mag + tr);
    return { teamId, classes, physPct: Math.round((phys / tot) * 100), magicPct: Math.round((mag / tot) * 100), truePct: Math.round((tr / tot) * 100), frontline: ps.filter((p) => champTags(p).includes('Tank')).length };
  });
}

/** Matchup de línea esperado (valor 0–100, ~50 neutro) según el motor de línea del proyecto; null si no aplica. */
export function laneMatchup(d: MatchDetail, myId: number): { value: number; verdict: string } | null {
  const me = d.players.find((p) => p.participantId === myId);
  const role = me?.role ? ROLE_MAP[me.role] : undefined;
  if (!me || !me.championId || !role) return null;
  const opp = d.players.find((p) => p.teamId !== me.teamId && p.role === me.role);
  if (!opp?.championId) return null;
  const mate = (team: number, r: string) => d.players.find((p) => p.teamId === team && p.role === r && p.championId);
  const lp = (p: MatchDetailPlayer | undefined, r: Role) => (p?.championId ? { championId: p.championId, role: r } : undefined);
  try {
    const a = calculateLaneValue({
      ally: { championId: me.championId, role }, opponent: { championId: opp.championId, role },
      ...(role === 'ADC' ? { allySupport: lp(mate(me.teamId, 'UTILITY'), 'SUPPORT'), opponentSupport: lp(mate(opp.teamId, 'UTILITY'), 'SUPPORT') } : {}),
      ...(role === 'SUPPORT' ? { allyAdc: lp(mate(me.teamId, 'BOTTOM'), 'ADC'), opponentAdc: lp(mate(opp.teamId, 'BOTTOM'), 'ADC') } : {}),
    });
    return { value: Math.round(a.laneValue), verdict: a.laneVerdict };
  } catch { return null; }
}

export type DefenseKind = 'ARMOR' | 'MAGIC_RESIST';
export interface DefenseProfile { builds: boolean; source: 'LADDER' | 'TAGS'; /** Ítems finales completos más usados en Master+ con esa resistencia. */ commonItemIds: number[]; /** Build habitual completa (top ítems finales). */ topItemIds: number[] }
/**
 * ¿Este campeón suele itemizar armadura/RM? Con datos Master+ (ítems finales por campeón+rol) se mide el % de partidas
 * con algún ítem de esa resistencia; sin datos se usa la clase (tiradores, magos y asesinos puros no suelen).
 */
export function defenseProfile(p: MatchDetailPlayer, kind: DefenseKind, itemInfo?: (id: number) => ItemInfo | undefined): DefenseProfile {
  const role = p.role ? ROLE_MAP[p.role] : undefined;
  const lb = p.championId && role ? getLadderBuild(p.championId, role) : null;
  if (lb && lb.n >= 30 && itemInfo) {
    let games = 0; const common: Array<[number, number]> = []; const all: Array<[number, number]> = [];
    for (const [id, n] of lb.items) {
      const it = itemInfo(id); if (!it) continue; const c = classifyItem(it);
      if (c.completed) all.push([id, n]);
      if (c.needs.includes(kind) && c.completed) { games += n; common.push([id, n]); }
    }
    return { builds: games / lb.n >= 0.3, source: 'LADDER', commonItemIds: common.sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]), topItemIds: all.sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]) };
  }
  const tags = champTags(p);
  const squishy = !tags.includes('Tank') && !tags.includes('Fighter') && !tags.includes('Support');
  return { builds: !squishy, source: 'TAGS', commonItemIds: [], topItemIds: [] };
}

/** Zona del mapa de un punto respecto a mi lado (la frontera es el río, x+y ≈ 14870). */
export type MapZone = 'OWN' | 'RIVER' | 'ENEMY';
export function mapZone(x: number, y: number, myTeam: 100 | 200): MapZone {
  const s = x + y; const mid = 14870; const margin = 1500;
  const rel = myTeam === 100 ? s - mid : mid - s; // >0 = hacia la base rival
  return rel > margin ? 'ENEMY' : rel < -margin ? 'OWN' : 'RIVER';
}
