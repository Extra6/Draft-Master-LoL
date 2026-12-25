/**
 * Features empíricas compactas de composición de equipo listas para modelos regularizados (L2).
 * Cero reglas manuales ni listas de campeones: usa solo proporciones reales de daño de ladder (`ladderDamageLabels`),
 * ventaja temprana (`edge10` de `ladderMeta`), winrate tardío (`len[35+]` de `ladderBuilds`) y fuerza base por rol.
 */
import type { Role } from '../types';
import { getLadderBuild } from '../builds/ladderBuilds';
import type { LadderDamageLabel } from '../builds/ladderDamageLabels';
import { ladderChampionStats, ladderRole } from '../utils/ladderMeta';
import { safeLogit } from '../utils/empiricalResiduals';

export interface CompSlot {
  championId: string | null;
  role: Role | null;
}

export interface EmpiricalTeamCompVector {
  /** Diferencia de proporción de daño físico (aliados − rivales), rango [-1, 1]. */
  physicalShareDiff: number;
  /** Exceso de desbalance de daño propio respecto a 50/50 (0 = balanceado, positivo = demasiado AD o AP). */
  ownDamageSkewPenalty: number;
  /** Diferencia de ventaja temprana media @10 (en cientos de oro). */
  earlyEdge10Diff: number;
  /** Diferencia de winrate observado en partidas largas (35+ min, contraído). */
  late35WrDiff: number;
  /** Diferencia media de fuerza de rol en log-odds (aliados − rivales). */
  meanRoleLogitDiff: number;
  /** Dispersión (desviación estándar) de la fuerza de rol propia. */
  ownRoleLogitSpread: number;
  /** Cantidad total de slots con datos reales usados en el vector. */
  coveredSlots: number;
}

const LATE_SHRINK_K = 30;
const ROLE_SHRINK_K = 140;

function physValue(label: LadderDamageLabel | undefined): number | null {
  if (label === 'PHYSICAL') return 1;
  if (label === 'MAGIC') return 0;
  if (label === 'MIXED') return 0.5;
  return null;
}

function teamMetrics(
  slots: readonly CompSlot[],
  damageLabels: Readonly<Record<string, LadderDamageLabel>> | undefined,
) {
  let physSum = 0, physCount = 0;
  let e10Sum = 0, e10Count = 0;
  let lateSum = 0, lateCount = 0;
  const roleLogits: number[] = [];

  for (const s of slots) {
    if (!s.championId || !s.role) continue;
    const key = `${s.championId.toLowerCase()}@${s.role}`;
    const pv = physValue(damageLabels?.[key]);
    if (pv !== null) { physSum += pv; physCount++; }

    const rm = ladderRole(s.championId, s.role);
    if (rm && typeof rm.edge10 === 'number' && Number.isFinite(rm.edge10)) {
      e10Sum += rm.edge10 / 100;
      e10Count++;
    }

    const st = ladderChampionStats(s.championId, s.role);
    if (st && st.games >= 30) {
      const wr = (st.wins + 0.5 * ROLE_SHRINK_K) / (st.games + ROLE_SHRINK_K);
      roleLogits.push(safeLogit(wr));
    }

    const b = getLadderBuild(s.championId, s.role);
    const lateBucket = b?.len?.[3]; // ['<25', '25–30', '30–35', '35+']
    if (lateBucket && lateBucket[0] >= 10) {
      const lateWr = (lateBucket[1] + 0.5 * LATE_SHRINK_K) / (lateBucket[0] + LATE_SHRINK_K);
      lateSum += lateWr - 0.5;
      lateCount++;
    }
  }

  const meanLogit = roleLogits.length ? roleLogits.reduce((a, b) => a + b, 0) / roleLogits.length : 0;
  const varLogit = roleLogits.length > 1
    ? roleLogits.reduce((a, b) => a + (b - meanLogit) ** 2, 0) / roleLogits.length
    : 0;

  return {
    physShare: physCount > 0 ? physSum / physCount : null,
    early10: e10Count > 0 ? e10Sum / e10Count : 0,
    late35: lateCount > 0 ? lateSum / lateCount : 0,
    meanLogit,
    spreadLogit: Math.sqrt(varLogit),
    covered: roleLogits.length,
  };
}

/** Extrae el vector compacto de composición empírica entre dos equipos (aliados vs rivales). */
export function extractEmpiricalTeamCompFeatures(
  allies: readonly CompSlot[],
  enemies: readonly CompSlot[],
  damageLabels?: Readonly<Record<string, LadderDamageLabel>>,
): EmpiricalTeamCompVector {
  const m = teamMetrics(allies, damageLabels);
  const e = teamMetrics(enemies, damageLabels);
  const physicalShareDiff = m.physShare !== null && e.physShare !== null ? m.physShare - e.physShare : 0;
  // Penalización cuadrática suave si la composición se acerca a 100% daño físico o mágico (más de 75/25).
  const skewExcess = m.physShare !== null ? Math.max(0, Math.abs(m.physShare - 0.5) - 0.25) : 0;
  return {
    physicalShareDiff: Math.round(physicalShareDiff * 1000) / 1000,
    ownDamageSkewPenalty: Math.round(skewExcess * skewExcess * 10000) / 10000,
    earlyEdge10Diff: Math.round((m.early10 - e.early10) * 1000) / 1000,
    late35WrDiff: Math.round((m.late35 - e.late35) * 1000) / 1000,
    meanRoleLogitDiff: Math.round((m.meanLogit - e.meanLogit) * 1000) / 1000,
    ownRoleLogitSpread: Math.round(m.spreadLogit * 1000) / 1000,
    coveredSlots: m.covered + e.covered,
  };
}
