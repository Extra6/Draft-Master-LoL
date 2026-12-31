/**
 * Orquestación del ranking v2. El orden se decide SOLO con estimaciones competitivas (`compareCompetitive`);
 * las señales personales se adjuntan después y nunca se leen al ordenar.
 */
import type { Role } from '../types';
import type { PlayerProfile } from '../companion/playerProfile';
import { createPersonalizationProvider, type PersonalizationProvider } from './personalization';
import type { CompetitiveEstimate, CompetitiveEstimator, EvidenceSource, RankedItem, RecommendView } from './types';

const STATE_RANK: Record<CompetitiveEstimate['state'], number> = { ESTIMATED: 0, INSUFFICIENT: 1, NO_DATA: 2, INVALID: 3 };

/**
 * Orden total determinista. ESTIMATED primero (media desc); luego los sin estimación, SIN puntaje ficticio.
 * Desempates definidos: más partidas, luego championId ascendente.
 */
export function compareCompetitive(a: CompetitiveEstimate, b: CompetitiveEstimate): number {
  const sa = STATE_RANK[a.state], sb = STATE_RANK[b.state];
  if (sa !== sb) return sa - sb;
  if (a.state === 'ESTIMATED' && a.mean !== b.mean) return (b.mean as number) - (a.mean as number);
  const ga = a.games ?? -1, gb = b.games ?? -1;
  if (ga !== gb) return gb - ga;
  return a.championId < b.championId ? -1 : a.championId > b.championId ? 1 : 0;
}

export interface RankingInput {
  view: RecommendView;
  role: Role;
  candidateIds: readonly string[];
  evidence: EvidenceSource;
  estimator: CompetitiveEstimator;
  personalization?: PersonalizationProvider;
  profile?: PlayerProfile | null;
  /** Campeones pedidos explícitamente: aparecen aunque queden fuera del corte o tengan poca evidencia. */
  pinnedIds?: readonly string[];
  /** Cantidad máxima de ítems (sin contar los fijados). Sin valor: lista completa. */
  limit?: number;
  /** Caché opcional de estimaciones por `${role}|${id}` (válida mientras no cambie la fuente/estimador). */
  cache?: Map<string, CompetitiveEstimate>;
}

export function estimateFor(input: Pick<RankingInput, 'evidence' | 'estimator' | 'cache'>, role: Role, id: string): CompetitiveEstimate {
  const key = `${role}|${id}`;
  const hit = input.cache?.get(key);
  if (hit) return hit;
  let ev = null;
  try { ev = input.evidence.roleEvidence(id, role); } catch { ev = null; }
  const est = input.estimator.estimate(id, role, ev);
  input.cache?.set(key, est);
  return est;
}

const cleanIds = (ids: readonly unknown[] | undefined): string[] => {
  const seen = new Set<string>();
  for (const v of ids ?? []) if (typeof v === 'string' && v.length > 0) seen.add(v);
  return [...seen];
};

export function rankRecommendations(input: RankingInput): RankedItem[] {
  const ids = cleanIds(input.candidateIds);
  const pinned = new Set(cleanIds(input.pinnedIds));
  for (const p of pinned) if (!ids.includes(p)) ids.push(p);
  const ordered = ids.map((id) => estimateFor(input, input.role, id)).sort(compareCompetitive);
  const limit = typeof input.limit === 'number' && input.limit >= 0 ? Math.floor(input.limit) : ordered.length;
  const personalized = input.view === 'personalized';
  const provider = input.personalization ?? createPersonalizationProvider();
  const items: RankedItem[] = [];
  ordered.forEach((estimate, i) => {
    const inCut = i < limit;
    if (!inCut && !pinned.has(estimate.championId)) return;
    const personal = personalized ? provider.signals(estimate.championId, input.role, estimate, input.profile ?? null) : null;
    items.push({ championId: estimate.championId, position: i + 1, estimate, personal, pinned: !inCut });
  });
  return items;
}
