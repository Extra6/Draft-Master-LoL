/**
 * Parámetros adaptativos por rol y por fase del draft (sin listas hardcodeadas ni reglas por campeón).
 * Los valores por defecto son uniformes entre los 5 roles; `fitRoleEvidenceParams` permite calibrarlos
 * exclusivamente con datos reales de entrenamiento mediante búsqueda en grilla determinista.
 */
import type { Role } from '../types';
import { ROLES_ORDER } from '../utils/empiricalResiduals';

export interface RoleEvidenceParams {
  /** Contracción bayesiana del winrate de rol hacia 0.50. */
  roleK: number;
  /** Contracción bayesiana de pares (duelo/sinergia/cruce) hacia la expectativa previa. */
  pairK: number;
  /** Peso del residuo de cruce directo de línea. */
  laneWeight: number;
  /** Peso del residuo de sinergia aliada. */
  synWeight: number;
  /** Peso del residuo de cruces contra enemigos de otros roles. */
  crossWeight: number;
  /** Peso de la señal de seguridad en Blind Pick (se escala por fracción de rivales aún ocultos). */
  blindRiskWeight: number;
}

export const DEFAULT_ROLE_EVIDENCE_PARAMS: Readonly<RoleEvidenceParams> = {
  roleK: 140,
  pairK: 35,
  laneWeight: 0.75,
  synWeight: 0.45,
  crossWeight: 0.35,
  blindRiskWeight: 0.35,
};

export type RoleParamsMap = Record<Role, RoleEvidenceParams>;

export function createUniformRoleParams(
  base: Partial<RoleEvidenceParams> = {},
): RoleParamsMap {
  const p: RoleEvidenceParams = { ...DEFAULT_ROLE_EVIDENCE_PARAMS, ...base };
  return {
    TOP: { ...p },
    JUNGLE: { ...p },
    MID: { ...p },
    ADC: { ...p },
    SUPPORT: { ...p },
  };
}

/**
 * Interpola suavemente los pesos según la fracción de rivales visibles en el draft (`0..5`).
 * - Draft temprano (pocos rivales visibles): pesa más la seguridad en blind pick y la fuerza base.
 * - Draft tardío (casi todo revelado): atenúa blind pick a 0 y prioriza el cruce directo + cruces cruzados.
 */
export function phaseAdjustedWeights(
  enemyPickCount: number,
  base: RoleEvidenceParams = DEFAULT_ROLE_EVIDENCE_PARAMS,
): RoleEvidenceParams {
  const revealedFrac = Math.max(0, Math.min(1, (Number.isFinite(enemyPickCount) ? enemyPickCount : 0) / 5));
  const hiddenFrac = 1 - revealedFrac;
  return {
    ...base,
    laneWeight: base.laneWeight * (0.7 + 0.55 * revealedFrac),
    crossWeight: base.crossWeight * (0.6 + 0.6 * revealedFrac),
    synWeight: base.synWeight,
    blindRiskWeight: base.blindRiskWeight * hiddenFrac,
  };
}

/**
 * Calibra parámetros por rol mediante una grilla determinista sobre una función objetivo de validación interna
 * (p. ej. log-loss o −Δpct en split temporal de entrenamiento). No usa conocimiento previo por rol ni por campeón.
 */
export function fitRoleEvidenceParams(
  scoreFn: (role: Role, params: RoleEvidenceParams) => number,
  grid: {
    roleKs?: readonly number[];
    pairKs?: readonly number[];
    laneWeights?: readonly number[];
    synWeights?: readonly number[];
  } = {},
): RoleParamsMap {
  const roleKs = grid.roleKs ?? [80, 140, 220];
  const pairKs = grid.pairKs ?? [25, 45];
  const laneWeights = grid.laneWeights ?? [0.4, 0.75, 1.0];
  const synWeights = grid.synWeights ?? [0.25, 0.45, 0.65];

  const out = createUniformRoleParams();
  for (const role of ROLES_ORDER) {
    let bestScore = -Infinity;
    let best = out[role];
    for (const roleK of roleKs) {
      for (const pairK of pairKs) {
        for (const laneWeight of laneWeights) {
          for (const synWeight of synWeights) {
            const cand: RoleEvidenceParams = {
              ...DEFAULT_ROLE_EVIDENCE_PARAMS,
              roleK,
              pairK,
              laneWeight,
              synWeight,
            };
            const s = scoreFn(role, cand);
            if (Number.isFinite(s) && s > bestScore) {
              bestScore = s;
              best = cand;
            }
          }
        }
      }
    }
    out[role] = best;
  }
  return out;
}
