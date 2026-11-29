/**
 * Perfil de línea CONTEXTUAL.
 *
 * Los perfiles de championLaneProfiles.ts son un PRIOR de la fase de líneas (niveles 1-6, sin ítems core):
 * no son reglas fijas. Waveclear, poke, sustain o presión cambian con ítems, nivel, jugador y matchup.
 * Este módulo corrige el prior con dos fuentes, sin nombres de campeones hardcodeados:
 *
 *  1) EVIDENCIA EMPÍRICA (Oracle's Elixir, ponderada por recencia, contraída por muestra): el diferencial real
 *     de oro/CS/XP @10 y @15 contra el rival directo corrige presión/poder temprano/prioridad; el winrate en
 *     partidas largas vs cortas corrige el escalado.
 *  2) FASE: en la fase MEDIA (tras ítems core) las herramientas escalan según la propia curva de poder del
 *     prior (un campeón cuyo poder medio supera al temprano gana waveclear/poke/presión; uno que decae, los pierde).
 *
 * Cada ajuste es de ±1 nivel como máximo y solo con evidencia/curva que lo justifique.
 */
import type { Role } from '../types';
import { getChampionLaneProfile, type ChampionLaneProfile, type LaneRating } from './championLaneProfiles';
import { proLanePhase, proRoles } from './proMeta';

export type LanePhase = 'EARLY' | 'MID';

const ORDER: LaneRating[] = ['NONE', 'LOW', 'MEDIUM', 'HIGH', 'VERY_HIGH'];
const lvl = (r?: LaneRating) => Math.max(0, ORDER.indexOf(r ?? 'NONE'));
const bump = (r: LaneRating, d: number): LaneRating => ORDER[Math.max(1, Math.min(4, lvl(r) + d))] ?? r;
/** Solo ajusta ratings que existen (NONE = herramienta ausente: no se inventa). */
const adj = (r: LaneRating, d: number): LaneRating => (r === 'NONE' || d === 0 ? r : bump(r, d));

const cache = new Map<string, ChampionLaneProfile>();

export function getContextualLaneProfile(id: string, role?: Role, phase: LanePhase = 'EARLY'): ChampionLaneProfile {
  const base = getChampionLaneProfile(id);
  const r: Role | undefined = role ?? proRoles(id, 0.3)?.[0]?.role;
  const k = `${id.toLowerCase()}|${r ?? '-'}|${phase}`;
  const hit = cache.get(k);
  if (hit) return hit;

  const out: ChampionLaneProfile = { ...base };
  const notes: string[] = [];

  // 1) Corrección empírica (misma en ambas fases: es el resultado real de la línea).
  const ph = r ? proLanePhase(id, r) : null;
  if (ph) {
    const lead = ph.gd10 >= 120 ? 1 : ph.gd10 <= -120 ? -1 : 0;
    const csLead = ph.csd10 >= 3 ? 1 : ph.csd10 <= -3 ? -1 : 0;
    if (lead) {
      out.earlyPressure = adj(out.earlyPressure, lead);
      out.earlyPower = adj(out.earlyPower, lead);
      notes.push(`oro@10 ${ph.gd10 >= 0 ? '+' : ''}${Math.round(ph.gd10)} (pro)`);
    }
    if (csLead) out.lanePriority = adj(out.lanePriority, csLead);
    if (ph.longEdge !== null && Math.abs(ph.longEdge) >= 0.08) {
      out.scaling = adj(out.scaling, ph.longEdge > 0 ? 1 : -1);
      notes.push(`escala ${ph.longEdge > 0 ? 'mejor' : 'peor'} en partidas largas (pro)`);
    }
  }

  // 2) Fase media: las herramientas siguen la curva de poder del propio perfil.
  if (phase === 'MID') {
    const spike = lvl(base.midPower) - lvl(base.earlyPower);
    const d = spike >= 1 ? 1 : spike <= -1 ? -1 : 0;
    if (d !== 0) {
      out.waveclear = adj(out.waveclear, d);
      out.earlyPressure = adj(out.earlyPressure, d);
      out.poke = adj(out.poke, d);
      out.laneSustain = adj(out.laneSustain, d);
      notes.push(d > 0 ? 'herramientas de línea crecen con ítems/niveles' : 'herramientas de línea pierden peso tras la fase de líneas');
    }
  }

  if (notes.length) out.notes = `${base.notes ? base.notes + ' · ' : ''}Contexto (${phase === 'MID' ? 'fase media' : 'líneas'}): ${notes.join('; ')}.`;
  cache.set(k, out);
  return out;
}
