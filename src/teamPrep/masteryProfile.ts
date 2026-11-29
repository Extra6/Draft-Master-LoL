/**
 * Perfil de maestría relevante. Tener puntos con casi todos los campeones no significa dominarlos:
 * un campeón cuenta como "maestría relevante" solo si supera un mínimo absoluto de puntos Y forma parte del
 * grueso de la maestría (el conjunto que reúne el 70% de los puntos) o, aunque quede fuera por una cuenta muy
 * concentrada en pocos campeones, alcanza al menos el 10% del campeón principal. Así una cuenta "one-trick"
 * no oculta a sus otros campeones sólidos, y los puntos residuales de 170 campeones no inflan el número.
 */
export const MASTERY_RELEVANT_MIN_POINTS = 40_000;
const BULK_SHARE = 0.7;
const REL_TO_TOP = 0.1;

export interface MasteryProfile {
  /** Campeones distintos con algún punto. */
  withPoints: number;
  /** Campeones con maestría relevante (ver criterio arriba). */
  relevant: number;
  totalPoints: number;
  /** Porcentaje de los puntos totales que concentran los campeones relevantes. */
  relevantSharePct: number;
}

export function computeMasteryProfile(points: number[]): MasteryProfile {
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
  return { withPoints: pts.length, relevant, totalPoints: total, relevantSharePct: Math.round((relevantPts / total) * 100) };
}
