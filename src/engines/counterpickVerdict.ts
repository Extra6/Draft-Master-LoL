import type { CounterpickLabCandidate } from './autonomousDraftEngine';

export type CounterVerdict =
  | 'COUNTER_SOLIDO'
  | 'FAVORABLE_SITUACIONAL'
  | 'RESPUESTA_FUNCIONAL'
  | 'FLEX_RAZONABLE'
  | 'OFF_META_CON_COSTES'
  | 'NO_RECOMENDABLE';

export const COUNTER_VERDICT_LABEL: Record<CounterVerdict, string> = {
  COUNTER_SOLIDO: 'Counter sólido',
  FAVORABLE_SITUACIONAL: 'Favorable pero situacional',
  RESPUESTA_FUNCIONAL: 'Respuesta funcional',
  FLEX_RAZONABLE: 'Flex razonable',
  OFF_META_CON_COSTES: 'Off-meta con costes concretos',
  NO_RECOMENDABLE: 'No recomendable',
};

/** Frases que solo describen rango/espaciado/peel genérico: no son una ventaja de matchup verificable. */
const GENERIC = [
  /superior effective range/i, /defensive peel/i, /disengage peel/i, /attack range (priority|advantage)/i,
  /range (superiority|tier)/i, /spacing (advantage|control)/i, /holds .* range/i, /waveclear advantage/i,
  /gradually wears/i, /chips? away/i, /whittle/i, /baseline profile/i, /espaciado gen[eé]rico/i, /largely balanced/i,
  /ability-based spacing/i, /absolute spacing/i,
  /superioridad de rango/i, /prioridad de rango/i, /ventaja de (nivel de )?rango/i, /ventaja de alcance/i, /ventaja de espaciado/i,
  /desgasta/i, /desgastar/i, /sustain innato/i, /ventaja de limpieza de oleadas/i, /poke impacta sin oposici[oó]n/i, /quita bastante vida/i, /control absoluto del espaciado/i,
  /stat-check/i, /poder bruto temprano/i, /espaciado gen[eé]rico/i, /poke (reliably )?chunks/i, /lacks innate sustain/i, /innate (lane )?sustain/i, /poke lands uncontested/i, /commands an attack range advantage/i,
];

export function isGenericAdvantage(s: string): boolean {
  return GENERIC.some(r => r.test(s));
}

export interface CounterAssessment {
  verdict: CounterVerdict;
  label: string;
  /** Ventajas concretas (herramienta del kit que responde a algo del rival) */
  evidence: string[];
  costs: string[];
  genericDropped: number;
}

export function assessCounter(c: CounterpickLabCandidate): CounterAssessment {
  const concrete = c.advantages.filter(a => !isGenericAdvantage(a));
  const edges = c.mechanicalEdges
    .map(e => e.description)
    .filter(t => t && !isGenericAdvantage(t));
  const evidence = Array.from(new Set([...(c.causalEvidence ?? []), ...concrete, ...edges])).slice(0, 3);
  const costs = c.disadvantages.filter(a => !isGenericAdvantage(a)).slice(0, 2);
  const tier = c.viabilityTier.toLowerCase();
  const offMeta = tier.includes('off') || tier.includes('cost');
  const situational = tier.includes('situac');
  const dropped = c.advantages.length - concrete.length;
  const score = c.rankScore ?? c.laneValue;
  const strong = evidence.length >= 2 && score >= 62;
  let verdict: CounterVerdict;
  if (!evidence.length) verdict = 'NO_RECOMENDABLE';
  else if (offMeta) verdict = costs.length || score >= 56 ? 'OFF_META_CON_COSTES' : 'NO_RECOMENDABLE';
  else if (situational) verdict = score >= 55 ? 'FLEX_RAZONABLE' : 'RESPUESTA_FUNCIONAL';
  else if (strong) verdict = 'COUNTER_SOLIDO';
  else if (score >= 56) verdict = 'FAVORABLE_SITUACIONAL';
  else verdict = 'RESPUESTA_FUNCIONAL';
  return { verdict, label: COUNTER_VERDICT_LABEL[verdict], evidence, costs, genericDropped: dropped };
}
