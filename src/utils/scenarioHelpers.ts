import type { DraftEvaluation, DraftDecisionHistoryItem, Side, TurnType } from '../types';

/** Evaluación de reserva cuando el análisis en vivo no está disponible (el texto es del motor y se mantiene en español). */
export function buildUnavailableEvaluation(errorMsg: string): DraftEvaluation {
  return {
    score: 0,
    isUnavailable: true,
    explanation: `[Live AI Evaluation Unavailable] ${errorMsg}. El motor de análisis no se encuentra disponible temporalmente.`,
    pros: ['Selección confirmada en el tablero'],
    cons: ['Revisión táctica no disponible temporalmente'],
    alternativeSuggestions: [],
    tacticalTips: ['Mantener equilibrio de composición.', 'Verificar cobertura de roles clave.'],
  };
}

type EvalMetrics = Pick<DraftEvaluation, 'score' | 'laneValue' | 'compositionValue' | 'insight'>;

/** Registro de una decisión del usuario en el historial del draft (una fila de `userDecisionLogs`). */
export function buildUserDecisionLog(params: {
  turnIndex: number;
  type: TurnType;
  side: Side;
  championId: string;
  role?: DraftDecisionHistoryItem['role'];
  evaluation?: Partial<EvalMetrics> | null;
  fallbackEvaluation?: Partial<EvalMetrics> | null;
}): DraftDecisionHistoryItem {
  const e = params.evaluation;
  const f = params.fallbackEvaluation;
  return {
    turnIndex: params.turnIndex,
    type: params.type,
    side: params.side,
    championId: params.championId,
    role: params.role,
    score: e?.score ?? f?.score,
    laneValue: e?.laneValue ?? f?.laneValue,
    compositionValue: e?.compositionValue ?? f?.compositionValue,
    insight: e?.insight ?? f?.insight,
    actor: 'USER',
  } as DraftDecisionHistoryItem;
}
