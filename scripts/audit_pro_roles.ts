/**
 * Auditoría de consistencia: perfil estructural de roles vs. evidencia competitiva real (Oracle's Elixir).
 * Lista campeones cuyo rol "plausible" estructural casi no se juega en pro y viceversa, y el tier final tras la corrección.
 * Ejecutar: npx tsx scripts/audit_pro_roles.ts
 */
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { proChampion } from '../src/utils/proMeta';
import { getChampionRoleProfile, getRoleViabilityAssessment } from '../src/utils/championRoles';
import type { Role } from '../src/types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
let noData = 0, corrected = 0, mismatchPrimary = 0;
const rows: string[] = [];
for (const c of OFFICIAL_173_CHAMPIONS) {
  const pc = proChampion(c.id);
  if (!pc || pc.effectiveGames < 30) { noData++; continue; }
  const prof = getChampionRoleProfile(c.id, c.tags);
  const top = ROLES.map((r) => [r, pc.roleShare[r] ?? 0] as const).sort((a, b) => b[1] - a[1])[0];
  if (top[1] >= 0.6 && top[0] !== prof.primaryRole) { mismatchPrimary++; rows.push(`PRIMARIO ≠ pro: ${c.id} estructural=${prof.primaryRole} pro=${top[0]} (${Math.round(top[1] * 100)}%)`); }
  for (const r of prof.plausibleRoles) {
    const sh = pc.roleShare[r] ?? 0;
    if (r !== prof.primaryRole && sh < 0.02) { corrected++; rows.push(`plausible sin juego pro: ${c.id} ${r} ${(sh * 100).toFixed(1)}% → ${getRoleViabilityAssessment(c.id, r, c.tags).tier}`); }
  }
}
console.log(rows.join('\n'));
console.log(`\nCampeones sin muestra pro suficiente: ${noData}/${OFFICIAL_173_CHAMPIONS.length} · roles plausibles corregidos por evidencia: ${corrected} · primarios discordantes: ${mismatchPrimary}`);
