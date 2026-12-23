/**
 * Hechos mecánicos de CanonicalChampionIR para respaldar las explicaciones causales.
 * Vive aparte de causalReasons.ts a propósito: importar el compilador canónico desde un módulo que usa playerProfile
 * metía ~3 MB (compilador + datos) en cada función serverless de api/ (cold start). Solo el motor de picks lo importa.
 */
import {
  getCanonicalChampionIR,
  isFieldTrue,
  isTeamDisengageOrPeelToolFromIR,
  resolveParticipantRoleInfo,
} from './canonical';
import { getChampionRoleProfile } from '../utils/championRoles';
import type { Role } from '../types';

/**
 * Extrae hechos mecánicos concretos de CanonicalChampionIR para respaldar
 * las explicaciones causales sin inventar texto genérico.
 *
 * Usa el contrato consciente de rol (`isTeamDisengageOrPeelToolFromIR`) para no etiquetar
 * auto-peel de carries (Caitlyn E, Draven E, Quinn E, Tristana R, Vayne E, Jayce E, LeeSin R, Gragas E/R)
 * como peel/desenganche de equipo, y excluye `deathPrevention` propio (Tryndamere R) de "Rescate aliado".
 */
export function extractCanonicalBasis(
  championId: string,
  role?: Role,
  opts?: { ladderDamageOverride?: 'PHYSICAL' | 'MAGIC' | 'MIXED' },
): string[] {
  const basis: string[] = [];
  try {
    const ir = getCanonicalChampionIR(championId);
    const effectiveRole = role ?? getChampionRoleProfile(championId).primaryRole;
    const roleInfo = resolveParticipantRoleInfo(
      { championId, role: effectiveRole, roleConfirmed: true },
      undefined,
      ir,
    );
    if (isFieldTrue(ir.survivability.inflatedResistancesTank)) basis.push('Frontline tanque');
    if (isFieldTrue(ir.utility.hasAOEInitiation)) basis.push('Iniciación en área');
    if (isTeamDisengageOrPeelToolFromIR(ir, roleInfo)) basis.push('Peel/desenganche');
    if (isFieldTrue(ir.damageProfile.trueDamageThreat) || isFieldTrue(ir.damageProfile.sustainedAntiTank)) {
      basis.push('Anti-tanque');
    }
    if (isFieldTrue(ir.survivability.allyRescue)) {
      basis.push('Rescate aliado');
    }
    const dmgStyle = opts?.ladderDamageOverride ?? ir.damageProfile.primaryStyle.value;
    if (dmgStyle === 'MAGIC') basis.push('Daño mágico');
    else if (dmgStyle === 'PHYSICAL') basis.push('Daño físico');
    else if (dmgStyle === 'MIXED') basis.push('Daño mixto');
  } catch {
    /* IR faltante: degradar con gracia sin romper */
  }
  return basis.slice(0, 3);
}

/**
 * Separa explícitamente el daño intrínseco del kit (`kitDamageStyle`) del daño observado
 * en la build dominante de ladder (`buildDamageStyle`), sin que la build sobrescriba la identidad mecánica del campeón.
 * Puro y aditivo (Tanda 4B).
 */
export function extractDamageIdentityComparison(
  championId: string,
  _role?: Role,
  buildDamageStyle?: 'PHYSICAL' | 'MAGIC' | 'MIXED',
): {
  kitDamageStyle: 'PHYSICAL' | 'MAGIC' | 'MIXED' | 'UNKNOWN';
  buildDamageStyle: 'PHYSICAL' | 'MAGIC' | 'MIXED' | null;
  diverges: boolean;
} {
  try {
    const ir = getCanonicalChampionIR(championId);
    const rawKit = ir.damageProfile.primaryStyle.value;
    const kitDamageStyle: 'PHYSICAL' | 'MAGIC' | 'MIXED' | 'UNKNOWN' =
      rawKit === 'PHYSICAL' || rawKit === 'MAGIC' || rawKit === 'MIXED' ? rawKit : 'UNKNOWN';
    const bStyle = buildDamageStyle ?? null;
    const diverges =
      bStyle !== null &&
      kitDamageStyle !== 'UNKNOWN' &&
      kitDamageStyle !== 'MIXED' &&
      bStyle !== 'MIXED' &&
      kitDamageStyle !== bStyle;
    return { kitDamageStyle, buildDamageStyle: bStyle, diverges };
  } catch {
    return { kitDamageStyle: 'UNKNOWN', buildDamageStyle: buildDamageStyle ?? null, diverges: false };
  }
}
