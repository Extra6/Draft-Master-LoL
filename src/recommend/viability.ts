/**
 * Viabilidad campeón-rol (dimensión SEPARADA de la fuerza competitiva observada).
 *
 * Qué mide (y qué no):
 *  - `structuralFactor`: duda mecánica del kit para este rol (p. ej. un kit cuya economía depende de recursos de jungla).
 *    Es una tabla pequeña y explícita de hechos mecánicos, NO una lista de campeones prohibidos: nunca excluye y la
 *    evidencia de uso real la contrarresta de forma continua.
 *  - `usageEvidence`: cuánto uso real en el rol respalda que el kit funciona ahí (n/(n+N_MEDIO)), sin mirar el winrate.
 *  - `convention`: etiqueta descriptiva (habitual / ocasional / experimental). NO ordena ni excluye.
 * La frecuencia de uso no se convierte en fuerza competitiva y la fuerza no se convierte en viabilidad.
 */
import type { Role } from '../types';
import type { Convention, KitDependency, PriorPenalty, RoleEvidence, ViabilityAssessment } from './types';

export interface KitNote {
  dependency: KitDependency;
  /** Roles donde la dependencia se cumple (el recurso existe). Fuera de ellos aplica la duda estructural. */
  satisfiedIn: readonly Role[];
  /** Factor estructural 0..1 en los demás roles (1 = sin duda). Provisional, no validado fuera de muestra. */
  factorElsewhere: number;
  /** Hecho mecánico que justifica la entrada. */
  rationale: string;
}

/**
 * Tabla de hechos mecánicos del kit. Pequeña a propósito: solo entradas con una dependencia de recursos de mapa
 * clara. Agregar un campeón aquí exige citar el mecanismo; no es una lista de roles permitidos.
 */
export const KIT_NOTES: Readonly<Record<string, KitNote>> = {
  Kindred: {
    dependency: 'JUNGLE_RESOURCES',
    satisfiedIn: ['JUNGLE'],
    factorElsewhere: 0.35,
    rationale: 'La progresión de Kindred gira en torno a marcas de caza, campamentos grandes y Smite: en calle no tiene la misma economía de marcas.',
  },
};

export interface ViabilityConfig {
  /**
   * Prior de "uso fuera de rol": δ(own) = usageDeltaMax·exp(−own/usageDeltaScale) puntos de winrate, con own = fracción de las
   * partidas del campeón que ocurren en este rol. AJUSTADA a datos: en los conteos por parche de ladderBuilds el residual del
   * winrate del parche nuevo frente a la estimación con K=975 fue −7,1 pp (own<1 %), −1,9 (1–2 %), −1,4 (2–5 %), −0,5 (5–10 %),
   * ≈0 desde 10 %. Ajuste por validación cruzada entre mitades de campeones: mejora el MSE fuera de muestra en ambas mitades.
   * Con el K por rol estimado solo de parches previos, la región D 0,04–0,08 · escala 0,02–0,05 mejora ambas mitades; se toma D=0,06 · escala 0,03 (MSE −4 % frente a sin prior). Estable solo en orden de magnitud. No validado en el sellado.
   */
  usageDeltaMax: number;
  usageDeltaScale: number;
  /** Convencionalidad (solo etiqueta): fracción mínima de partidas propias en el rol para "habitual". */
  habitualShare: number;
  /** Convencionalidad: partidas mínimas en el rol y fracción mínima para "ocasional". */
  occasionalGames: number;
  occasionalShare: number;
}

export const DEFAULT_VIABILITY_CONFIG: ViabilityConfig = {
  usageDeltaMax: 0.06,
  usageDeltaScale: 0.03,
  habitualShare: 0.3,
  occasionalGames: 100,
  occasionalShare: 0.05,
};

export function conventionOf(evidence: RoleEvidence | null, cfg: ViabilityConfig = DEFAULT_VIABILITY_CONFIG): { convention: Convention; ownShare: number | null } {
  if (!evidence || !Number.isFinite(evidence.games) || evidence.games < 0) return { convention: 'UNKNOWN', ownShare: null };
  const total = evidence.championGames;
  if (typeof total !== 'number' || !Number.isFinite(total) || total <= 0) return { convention: 'UNKNOWN', ownShare: null };
  const ownShare = Math.min(1, evidence.games / total);
  if (ownShare >= cfg.habitualShare) return { convention: 'HABITUAL', ownShare };
  if (evidence.games >= cfg.occasionalGames && ownShare >= cfg.occasionalShare) return { convention: 'OCCASIONAL', ownShare };
  return { convention: 'EXPERIMENTAL', ownShare };
}

/** Penalización de prior (fracción de winrate) por uso fuera de rol; 0 si no se conoce la fracción (desconocido ≠ penalizado). */
export function usageDelta(ownShare: number | null, cfg: ViabilityConfig = DEFAULT_VIABILITY_CONFIG): number {
  if (ownShare === null || !Number.isFinite(ownShare) || ownShare < 0) return 0;
  return cfg.usageDeltaMax * Math.exp(-Math.min(1, ownShare) / cfg.usageDeltaScale);
}

/**
 * Evalúa la viabilidad. `kitDeltaMax` es el desplazamiento máximo de la prior por duda mecánica (fracción de winrate).
 * `kappa` (K del rol) permite informar cuánto pesan los datos frente a la prior.
 */
export function assessViability(championId: string, role: Role, evidence: RoleEvidence | null, cfg: ViabilityConfig = DEFAULT_VIABILITY_CONFIG, notes: Readonly<Record<string, KitNote>> = KIT_NOTES, kitDeltaMax = 0.04, kappa: number | null = null): ViabilityAssessment {
  const note = Object.prototype.hasOwnProperty.call(notes, championId) ? notes[championId] : undefined;
  const doubt = !!note && !note.satisfiedIn.includes(role);
  const structuralFactor = doubt && note ? Math.min(1, Math.max(0, note.factorElsewhere)) : 1;
  const { convention, ownShare } = conventionOf(evidence, cfg);
  const penalties: PriorPenalty[] = [];
  if (doubt && note) penalties.push({ code: 'KIT_DEPENDENCY', pp: kitDeltaMax * (1 - structuralFactor) * 100, reason: note.rationale });
  const ud = usageDelta(ownShare, cfg);
  if (ud > 1e-4) penalties.push({ code: 'OFF_ROLE_USAGE', pp: ud * 100, reason: 'Pocas de las partidas del campeón ocurren en este rol: en parches anteriores esos picks rindieron por debajo de lo estimado.' });
  const games = evidence && Number.isFinite(evidence.games) && evidence.games > 0 ? evidence.games : 0;
  return {
    kitDependency: doubt && note ? note.dependency : null,
    structuralFactor,
    ownShare,
    convention,
    penalties,
    priorShiftPp: penalties.reduce((t, x) => t + x.pp, 0),
    dataWeight: kappa === null ? null : Math.min(evidence?.effectiveGames ?? games, games * 1.5) / (Math.min(evidence?.effectiveGames ?? games, games * 1.5) + kappa),
  };
}
