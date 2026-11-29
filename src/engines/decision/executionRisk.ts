/**
 * Riesgo de ejecución: dificultad mecánica del campeón × experiencia del jugador.
 * Un campeón difícil en manos sin práctica rinde menos que su valor teórico; uno fácil
 * apenas pierde. Es un ajuste acotado (≤ 0) y solo se aplica con datos propios (Team Prep).
 * No inventa datos: sin dificultad canónica conocida, no hay ajuste.
 */
import { CANONICAL_CHAMPION_DETAILS } from '../../utils/codexData';

export type Difficulty = 'Easy' | 'Medium' | 'Hard' | 'Vanguard' | 'Extreme';

const DIFFICULTY_WEIGHT: Record<Difficulty, number> = {
  Easy: 0,
  Medium: 0.25,
  Hard: 0.7,
  Vanguard: 0.85,
  Extreme: 1,
};

/** Cuánto de la penalización máxima aplica según la experiencia real del jugador con el pick. */
const EXPERIENCE_EXPOSURE: Record<string, number> = {
  NO_DATA: 0, // sin datos no se infiere nada
  INSUFFICIENT: 0.85,
  OCCASIONAL: 0.45,
  FREQUENT: 0,
};

export const MAX_EXECUTION_PENALTY = 0.6;

export function championDifficulty(champId: string): Difficulty | null {
  const d = CANONICAL_CHAMPION_DETAILS[champId]?.difficulty;
  return d && d in DIFFICULTY_WEIGHT ? (d as Difficulty) : null;
}

export function executionRiskPenalty(
  champId: string,
  band: string,
  masteryPoints?: number | null,
): { penalty: number; difficulty: Difficulty | null } {
  const difficulty = championDifficulty(champId);
  if (!difficulty) return { penalty: 0, difficulty: null };
  let exposure = EXPERIENCE_EXPOSURE[band] ?? 0;
  // Maestría alta alivia el riesgo aunque el historial reciente sea escaso.
  if (masteryPoints && exposure > 0) {
    const relief = Math.min(0.6, masteryPoints / 150000);
    exposure *= 1 - relief;
  }
  const penalty = -Math.round(MAX_EXECUTION_PENALTY * DIFFICULTY_WEIGHT[difficulty] * exposure * 100) / 100;
  return { penalty: penalty === 0 ? 0 : penalty, difficulty };
}
