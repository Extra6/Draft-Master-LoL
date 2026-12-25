/**
 * Rankers de PESOS UNITARIOS (sin ajustar nada): suman componentes ya contraídos del candidato con el draft visible.
 * Sirven para comparar, de forma limpia y sin sobreajuste, qué componentes aportan: rol, cruce directo de línea, cruce contra TODOS los
 * enemigos visibles (cualquier rol), sinergia con aliados y la suma «equipo vs equipo».
 * `mean`: sinergia y cruces promediados por cantidad de pares (peso total constante); `sum`: sumados (cada par aporta).
 */
import type { CandidateRanker } from './recommenderEval';
import { DEFAULT_SHRINKAGE_CONFIG, type LogisticStatsBundle, type ShrinkageConfig } from './logisticRecommender';
import type { Role } from '../types';

export interface FeatureSumSpec {
  role: boolean; lane: boolean; syn: boolean; cross: boolean;
  /** Suma por par en vez de promedio. */
  sum?: boolean;
  /** Sustituye el componente de rol (en unidades logit, ya centrado), p. ej. la fuerza Bradley–Terry. */
  roleOverride?: (champion: string, role: Role) => number;
}

const SYNERGY_SET = new Set<string>([
  'ADC|SUPPORT', 'SUPPORT|ADC',
  'JUNGLE|MID', 'MID|JUNGLE',
  'JUNGLE|TOP', 'TOP|JUNGLE',
  'JUNGLE|SUPPORT', 'SUPPORT|JUNGLE',
]);

const LOGIT_EPS = 1e-4;
const MAX_NORM_CACHE = 4096;
const _normCache = new Map<string, string>();

function norm(s: string): string {
  const hit = _normCache.get(s);
  if (hit !== undefined) return hit;
  const v = s.trim().toLowerCase();
  if (_normCache.size < MAX_NORM_CACHE) _normCache.set(s, v);
  return v;
}

function safeLogit(p: number): number {
  const c = !Number.isFinite(p) || p < LOGIT_EPS ? LOGIT_EPS : p > 1 - LOGIT_EPS ? 1 - LOGIT_EPS : p;
  return Math.log(c / (1 - c));
}

export function makeFeatureSumRanker(stats: LogisticStatsBundle, spec: FeatureSumSpec, shrinkage: ShrinkageConfig = DEFAULT_SHRINKAGE_CONFIG): CandidateRanker {
  const needRoleBase = spec.role && !spec.roleOverride;
  const needRoleStats = needRoleBase || spec.lane || spec.syn || spec.cross;
  const p0 = stats.roleStats.priorWinRate;
  const logitP0 = safeLogit(p0);
  const kRole = shrinkage.kRole;
  const kLane = shrinkage.kLane;
  const kSyn = shrinkage.kSyn;
  const kCross = shrinkage.kCross;
  const kRoleP0 = kRole * p0;

  return ({ draft, role, side, availableCandidates }) => {
    const mine = side === 'BLUE' ? draft.bluePicks : draft.redPicks;
    const theirs = side === 'BLUE' ? draft.redPicks : draft.bluePicks;
    const roleSuffix = `|${role}`;

    let oppNorm: string | null = null;
    if (spec.lane) {
      for (let i = 0; i < theirs.length; i++) {
        const s = theirs[i];
        if (s.role === role && s.championId) {
          oppNorm = norm(s.championId);
          break;
        }
      }
    }

    const allies: string[] = [];
    if (spec.syn) {
      for (let i = 0; i < mine.length; i++) {
        const a = mine[i];
        if (a.role === role || !a.championId) continue;
        if (!SYNERGY_SET.has(`${role}|${a.role}`)) continue;
        allies.push(`|${norm(a.championId)}|${a.role}`);
      }
    }

    const enemies: string[] = [];
    if (spec.cross) {
      for (let i = 0; i < theirs.length; i++) {
        const e = theirs[i];
        if (e.role === role || !e.championId) continue;
        enemies.push(`|${norm(e.championId)}|${e.role}`);
      }
    }

    const laneSuffix = oppNorm !== null ? `${roleSuffix}|${oppNorm}` : '';
    const hasLane = oppNorm !== null;
    const hasAllies = allies.length > 0;
    const hasEnemies = enemies.length > 0;

    const scored = new Array<{ id: string; s: number }>(availableCandidates.length);
    for (let i = 0; i < availableCandidates.length; i++) {
      const id = availableCandidates[i];
      let s = 0;
      let pRole = p0;
      let logitRole = logitP0;

      if (needRoleStats) {
        const cNorm = norm(id);
        const roleKey = `${cNorm}${roleSuffix}`;
        const roleRec = stats.roleStats.entries.get(roleKey);
        const roleGames = roleRec?.games ?? 0;
        const roleWins = roleRec?.wins ?? 0;
        pRole = (roleWins + kRoleP0) / (roleGames + kRole);
        logitRole = safeLogit(pRole);

        if (spec.role) {
          s += spec.roleOverride ? spec.roleOverride(id, role) : (logitRole - logitP0);
        }
        if (spec.lane && hasLane) {
          const rec = stats.pairStats.lane.get(`${cNorm}${laneSuffix}`);
          if (rec && rec.games > 0) {
            const pLane = (rec.wins + kLane * pRole) / (rec.games + kLane);
            s += safeLogit(pLane) - logitRole;
          }
        }
        if (spec.syn && hasAllies) {
          let synPairs = 0;
          let synSum = 0;
          for (let j = 0; j < allies.length; j++) {
            const rec = stats.pairStats.synergy.get(`${roleKey}${allies[j]}`);
            if (rec && rec.games > 0) {
              const pSyn = (rec.wins + kSyn * pRole) / (rec.games + kSyn);
              synSum += safeLogit(pSyn) - logitRole;
              synPairs++;
            }
          }
          if (synPairs > 0) s += spec.sum ? synSum : (synSum / synPairs);
        }
        if (spec.cross && hasEnemies) {
          let crossPairs = 0;
          let crossSum = 0;
          for (let j = 0; j < enemies.length; j++) {
            const rec = stats.crossEnemy.get(`${roleKey}${enemies[j]}`);
            if (rec && rec.games > 0) {
              const pCross = (rec.wins + kCross * pRole) / (rec.games + kCross);
              crossSum += safeLogit(pCross) - logitRole;
              crossPairs++;
            }
          }
          if (crossPairs > 0) s += spec.sum ? crossSum : (crossSum / crossPairs);
        }
      } else if (spec.role && spec.roleOverride) {
        s += spec.roleOverride(id, role);
      }

      scored[i] = { id, s };
    }
    scored.sort((a, b) => b.s - a.s || a.id.localeCompare(b.id));
    const out = new Array<string>(scored.length);
    for (let i = 0; i < scored.length; i++) out[i] = scored[i].id;
    return out;
  };
}

/** Familia declarada ANTES de medir (sin ajuste de pesos). */
export const FEATURE_SUM_FAMILY: { name: string; spec: FeatureSumSpec }[] = [
  { name: 'fs: rol+cruce-todos-enemigos', spec: { role: true, lane: false, syn: false, cross: true } },
  { name: 'fs: rol+línea+cruce-todos', spec: { role: true, lane: true, syn: false, cross: true } },
  { name: 'fs: rol+sinergia+cruce-todos', spec: { role: true, lane: false, syn: true, cross: true } },
  { name: 'fs: equipo-vs-equipo (promedios)', spec: { role: true, lane: true, syn: true, cross: true } },
  { name: 'fs: equipo-vs-equipo (suma por par)', spec: { role: true, lane: true, syn: true, cross: true, sum: true } },
  { name: 'fs: solo enemigos (línea+cruce, sin rol)', spec: { role: false, lane: true, syn: false, cross: true } },
  { name: 'fs: solo aliados (sinergia, sin rol)', spec: { role: false, lane: false, syn: true, cross: false } },
];

/**
 * Conjunto por votación de rangos (Borda): suma de posiciones (menor = mejor) de varios rankers, con desempate por id.
 * Sin ajustar pesos: cada miembro vota igual (salvo `weights` declarados de antemano).
 */
export function makeBordaEnsemble(members: readonly CandidateRanker[], weights?: readonly number[]): CandidateRanker {
  return (input) => {
    const cands = input.availableCandidates;
    const C = cands.length;
    const idxById = new Map<string, number>();
    for (let i = 0; i < C; i++) {
      if (!idxById.has(cands[i])) idxById.set(cands[i], i);
    }
    const sums = new Float64Array(C);
    const hasScore = new Uint8Array(C);
    for (let mIdx = 0; mIdx < members.length; mIdx++) {
      const w = weights?.[mIdx] ?? 1;
      const ranked = members[mIdx](input);
      for (let pos = 0; pos < ranked.length; pos++) {
        const ci = idxById.get(ranked[pos]);
        if (ci !== undefined) {
          sums[ci] += w * pos;
          hasScore[ci] = 1;
        }
      }
    }
    const order = new Int32Array(C);
    for (let i = 0; i < C; i++) order[i] = i;
    order.sort((a, b) => {
      const ia = idxById.get(cands[a])!;
      const ib = idxById.get(cands[b])!;
      const sa = hasScore[ia] ? sums[ia] : 1e9;
      const sb = hasScore[ib] ? sums[ib] : 1e9;
      return sa - sb || cands[a].localeCompare(cands[b]);
    });
    const out = new Array<string>(C);
    for (let i = 0; i < C; i++) out[i] = cands[order[i]];
    return out;
  };
}
