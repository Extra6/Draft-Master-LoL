/**
 * Perfil de maestría relevante. Tener puntos con casi todos los campeones no significa dominarlos:
 * un campeón cuenta como "maestría relevante" solo si supera un mínimo absoluto de puntos Y forma parte del
 * grueso de la maestría (el conjunto que reúne el 70% de los puntos) o, aunque quede fuera por una cuenta muy
 * concentrada en pocos campeones, alcanza al menos el 10% del campeón principal. Así una cuenta "one-trick"
 * no oculta a sus otros campeones sólidos, y los puntos residuales de 170 campeones no inflan el número.
 */
export const MASTERY_RELEVANT_MIN_POINTS = 40_000;
/** Nivel mínimo de maestría para contar un campeón como "con maestría" (los puntos residuales de nivel 1-3 no cuentan). */
export const MASTERY_MIN_LEVEL = 4;
const BULK_SHARE = 0.7;
const REL_TO_TOP = 0.1;

export interface MasteryLike { masteryPoints: number; masteryLevel?: number | null }

export interface MasteryProfile {
  /** Campeones distintos con maestría nivel 4 o más (ver MASTERY_MIN_LEVEL). */
  withPoints: number;
  /** Campeones con maestría relevante (ver criterio arriba). */
  relevant: number;
  totalPoints: number;
  /** Porcentaje de los puntos totales que concentran los campeones relevantes. */
  relevantSharePct: number;
}

/**
 * Campeones con maestría de nivel ≥ 4 a partir de la lista guardada (top 80 por puntos: cubre todos los de nivel 4+ en la práctica).
 * `storedTotal` solo se usa si la lista no trae niveles (datos antiguos): ese total contaba cualquier punto, así que se descarta.
 */
export function countMasteryLevel4(masteries: MasteryLike[] | undefined | null, storedTotal?: number | null): number | null {
  if (masteries?.length && masteries.every((m) => typeof m.masteryLevel === 'number')) {
    return masteries.filter((m) => (m.masteryLevel as number) >= MASTERY_MIN_LEVEL).length;
  }
  void storedTotal;
  return null;
}

export function computeMasteryProfile(input: number[] | MasteryLike[]): MasteryProfile {
  const entries: MasteryLike[] = (input as Array<number | MasteryLike>).map((x) => (typeof x === 'number' ? { masteryPoints: x } : x));
  const levelsKnown = entries.length > 0 && entries.every((e) => typeof e.masteryLevel === 'number');
  const withLevel4 = levelsKnown ? entries.filter((e) => Number.isFinite(e.masteryPoints) && e.masteryPoints > 0 && (e.masteryLevel as number) >= MASTERY_MIN_LEVEL).length : null;
  const points = entries.map((e) => e.masteryPoints);
  const pts = points.filter((p) => Number.isFinite(p) && p > 0).sort((a, b) => b - a);
  const total = pts.reduce((s, p) => s + p, 0);
  if (!pts.length || total <= 0) return { withPoints: 0, relevant: 0, totalPoints: 0, relevantSharePct: 0 };
  const top = pts[0];
  let cum = 0;
  let relevant = 0;
  let relevantPts = 0;
  for (const p of pts) {
    const inBulk = cum / total < BULK_SHARE;
    if (p >= MASTERY_RELEVANT_MIN_POINTS && (inBulk || p >= REL_TO_TOP * top)) {
      relevant++;
      relevantPts += p;
    }
    cum += p;
  }
  return { withPoints: withLevel4 ?? pts.length, relevant, totalPoints: total, relevantSharePct: Math.round((relevantPts / total) * 100) };
}
