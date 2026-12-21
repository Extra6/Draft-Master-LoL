/**
 * Hechos mecánicos de CanonicalChampionIR para respaldar las explicaciones causales.
 * Vive aparte de causalReasons.ts a propósito: importar el compilador canónico desde un módulo que usa playerProfile
 * metía ~3 MB (compilador + datos) en cada función serverless de api/ (cold start). Solo el motor de picks lo importa.
 */
import { getCanonicalChampionIR, isFieldTrue } from './canonical';

/**
 * Extrae hechos mecánicos concretos de CanonicalChampionIR para respaldar
 * las explicaciones causales sin inventar texto genérico.
 */
export function extractCanonicalBasis(championId: string): string[] {
  const basis: string[] = [];
  try {
    const ir = getCanonicalChampionIR(championId);
    if (isFieldTrue(ir.survivability.inflatedResistancesTank)) basis.push('Frontline tanque');
    if (isFieldTrue(ir.utility.hasAOEInitiation)) basis.push('Iniciación en área');
    if (isFieldTrue(ir.crowdControlSummary.disengagePeel)) basis.push('Peel/desenganche');
    if (isFieldTrue(ir.damageProfile.trueDamageThreat) || isFieldTrue(ir.damageProfile.sustainedAntiTank)) {
      basis.push('Anti-tanque');
    }
    if (isFieldTrue(ir.survivability.allyRescue) || isFieldTrue(ir.survivability.deathPrevention)) {
      basis.push('Rescate aliado');
    }
    if (ir.damageProfile.primaryStyle.value === 'MAGIC') basis.push('Daño mágico');
    else if (ir.damageProfile.primaryStyle.value === 'PHYSICAL') basis.push('Daño físico');
    else if (ir.damageProfile.primaryStyle.value === 'MIXED') basis.push('Daño mixto');
  } catch {
    /* IR faltante: degradar con gracia sin romper */
  }
  return basis.slice(0, 3);
}
