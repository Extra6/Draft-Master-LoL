import type { BuilderRecommendation } from '../../types';
import type { DecisionReport } from './types';

const CLASS_LABEL: Record<string, string> = { SUPERIOR: 'Superior', EQUIVALENTE: 'Equivalente', ALTERNATIVA: 'Alternativa', DOMINADA: 'Dominada' };

/**
 * Proyecta el informe del Decision Engine al formato de recomendaciones de la UI.
 * Es la ÚNICA fuente de recomendaciones: Sandbox, panel de sugerencias y Decision Center leen el mismo informe.
 */
export function decisionToBuilderRecommendations(report: DecisionReport | null, max = 6): BuilderRecommendation[] {
  if (!report?.best) return [];
  const rows = [report.best, ...report.alternatives].filter(o => o.classification !== 'DOMINADA').slice(0, max);
  return rows.map(o => ({
    championId: o.action.championId,
    reasoning: [o.explanation.main, o.explanation.advantage].filter(Boolean).join(' '),
    tier: CLASS_LABEL[o.classification],
    overallScore: o.overallValue,
    deltaLane: o.marginal.deltaLane,
    deltaComp: o.marginal.deltaComp,
    deltaOverall: o.marginal.deltaOverall,
    resolvedNeeds: o.marginal.resolvedNeeds,
    unresolvedWeaknesses: o.marginal.remainingNeeds,
    enemyResponseRisk: o.explanation.risk,
    marginalTradeOff: o.explanation.whenToChoose,
  }));
}
