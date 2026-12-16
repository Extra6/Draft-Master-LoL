/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Stage 2 — Milestone 1 Verification & Benchmark Suite for CanonicalChampionIR.
 */

import assert from 'node:assert/strict';
import {
  clearCanonicalCache,
  compileAllCanonicalChampions,
  compileCanonicalChampion,
  getCanonicalCacheStats,
  getCanonicalChampionIR,
  type CanonicalChampionIR,
} from '../src/engines/canonical';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

const checks: string[] = [];
const pass = (label: string) => checks.push(label);

// 1. Cold compilation & cache determinism across all 173 official champions
clearCanonicalCache();
const coldStartStats = getCanonicalCacheStats();
assert.equal(coldStartStats.size, 0);
assert.equal(coldStartStats.hits, 0);
assert.equal(coldStartStats.misses, 0);

const allIR = compileAllCanonicalChampions();
const afterColdStats = getCanonicalCacheStats();
assert.equal(allIR.length, OFFICIAL_173_CHAMPIONS.length, 'Expected all 173 champions compiled');
assert.equal(afterColdStats.size, OFFICIAL_173_CHAMPIONS.length);
assert.equal(afterColdStats.compilations, OFFICIAL_173_CHAMPIONS.length);
assert.equal(afterColdStats.misses, OFFICIAL_173_CHAMPIONS.length);
assert.equal(afterColdStats.hits, 0);
assert.ok(afterColdStats.lastFullCompileMs !== null && afterColdStats.lastFullCompileMs >= 0);
pass(`Cold compilation of all ${allIR.length} champions in ${afterColdStats.lastFullCompileMs}ms`);

// Warm lookup benchmark
const tWarm0 = performance.now();
for (const c of OFFICIAL_173_CHAMPIONS) {
  const ir = getCanonicalChampionIR(c.id);
  assert.equal(ir.championId, c.id);
}
const warmMs = Math.round((performance.now() - tWarm0) * 1000) / 1000;
const afterWarmStats = getCanonicalCacheStats();
assert.equal(afterWarmStats.hits, OFFICIAL_173_CHAMPIONS.length);
assert.equal(afterWarmStats.misses, OFFICIAL_173_CHAMPIONS.length);
assert.equal(afterWarmStats.compilations, OFFICIAL_173_CHAMPIONS.length);
pass(`Warm O(1) lookup of all ${allIR.length} champions in ${warmMs}ms (100% cache hit on 2nd pass)`);

// Alias / formatting normalization & deterministic compilation equivalence
const ksante1 = getCanonicalChampionIR("K'Sante");
const ksante2 = getCanonicalChampionIR('KSante');
assert.equal(ksante1, ksante2, 'Normalized alias lookup must share canonical cache entry');
const ksanteRecompiled = compileCanonicalChampion('KSante');
assert.deepEqual(ksante1, ksanteRecompiled, 'Fresh compilation must match cached IR bit-for-bit');
pass('Alias normalization & deterministic fresh compilation equivalence');

// Memory / serialized payload measurement
const totalJsonBytes = allIR.reduce((acc, ir) => acc + Buffer.byteLength(JSON.stringify(ir), 'utf8'), 0);
const avgJsonKb = Math.round((totalJsonBytes / allIR.length / 1024) * 100) / 100;
pass(`Serialized IR footprint: ${(totalJsonBytes / (1024 * 1024)).toFixed(2)} MB total (~${avgJsonKb} KB/champion)`);

// 2. Explicit UNKNOWN preservation (no silent false/default coercion)
let roamUnknownCount = 0;
for (const ir of allIR) {
  if (ir.macroAndTemporal.roamPressure.value === 'UNKNOWN' && ir.macroAndTemporal.roamPressure.status === 'UNKNOWN') {
    roamUnknownCount++;
  }
  assert.ok(ir.verificationSummary.counts.VERIFIED > 0, `${ir.championId} missing VERIFIED fields`);
}
assert.equal(roamUnknownCount, allIR.length, 'roamPressure must remain explicit UNKNOWN on all 173 champions');

const unknownChamp = compileCanonicalChampion('NonExistentChampionXYZ_999');
assert.equal(unknownChamp.resourceType.status, 'UNKNOWN');
assert.equal(unknownChamp.resourceType.value, 'UNKNOWN');
assert.equal(unknownChamp.roles.primaryRole.status, 'UNKNOWN');
assert.equal(unknownChamp.roles.primaryRole.value, 'UNKNOWN');
assert.equal(unknownChamp.attackProfile.baseRange.status, 'UNKNOWN');
assert.equal(unknownChamp.attackProfile.baseRange.value, 'UNKNOWN');
assert.equal(unknownChamp.damageProfile.dealsPhysical.status, 'UNKNOWN');
assert.equal(unknownChamp.damageProfile.dealsPhysical.value, 'UNKNOWN');
assert.equal(unknownChamp.abilities.Q.name.status, 'UNKNOWN');
assert.equal(unknownChamp.abilities.Q.damage.trueDamage.status, 'UNKNOWN');
pass('Explicit UNKNOWN preservation verified across all 173 roamPressure fields and unmodeled fallback');

// 3. Conflict detection & preservation (no silent overwrites)
const byId = new Map<string, CanonicalChampionIR>(allIR.map(ir => [ir.normalizedId, ir]));
const get = (id: string) => {
  const ir = byId.get(id.toLowerCase().replace(/[^a-z0-9]/g, ''));
  assert.ok(ir, `Missing compiled IR for ${id}`);
  return ir;
};

const totalConflicts = allIR.reduce((acc, ir) => acc + ir.conflicts.length, 0);
assert.ok(totalConflicts >= 50, `Expected substantial cross-source conflicts preserved, got ${totalConflicts}`);

// Verify specific known conflict classes: dashDisagree, ccImmDisagree, dmgDisagree, ddragonDiscrepancies
assert.ok(get('caitlyn').conflicts.some(c => c.fieldPath.includes('hasAnyStoppableDash')));
assert.ok(get('darius').conflicts.some(c => c.fieldPath.includes('hasAnyStoppableDash')));
assert.ok(get('ornn').conflicts.some(c => c.fieldPath.includes('hasSustainedCCImmunity')));
assert.ok(get('fiora').conflicts.some(c => c.fieldPath.includes('hasSustainedCCImmunity')));
assert.ok(get('ksante').conflicts.some(c => c.fieldPath.includes('hasSustainedCCImmunity')));
assert.ok(get('morgana').conflicts.some(c => c.fieldPath.includes('hasSustainedCCImmunity')));
assert.equal(get('olaf').conflicts.some(c => c.fieldPath.includes('hasSustainedCCImmunity')), false);
assert.equal(get('malphite').abilityMobilitySummary.hasSustainedCCImmunity.value, false);
assert.equal(get('vi').abilityMobilitySummary.hasSustainedCCImmunity.value, false);
assert.ok(get('pyke').conflicts.some(c => c.fieldPath.includes('damageProfile.dealsTrue')));
assert.equal(get('pyke').damageProfile.dealsTrue.status, 'CONFLICTING');
assert.ok(get('twitch').conflicts.some(c => c.fieldPath.includes('damageProfile.dealsTrue')));
assert.ok(get('yone').conflicts.some(c => c.fieldPath.includes('damageProfile.dealsTrue')));
assert.equal(get('camille').damageProfile.dealsTrue.value, true);
assert.equal(get('ahri').damageProfile.dealsTrue.value, true);
pass(`Explicit conflict preservation verified (${totalConflicts} conflicts preserved across corpus)`);

// 4. Ability-level mobility & CC protection taxonomy benchmarks (Stage 1B invariants)
// Ornn: W unstoppable non-dash, E/R stoppable dashes, no sustained CC immunity
const ornn = get('Ornn');
assert.equal(ornn.abilities.W.ccProtection.kind.value, 'UNSTOPPABLE_DURING_CAST');
assert.equal(ornn.abilities.W.mobility.interruptibleByAntiDash.value, false);
assert.ok(
  ornn.abilityMobilitySummary.stoppableDashKeys.value !== 'UNKNOWN' &&
    ornn.abilityMobilitySummary.stoppableDashKeys.value.includes('E') &&
    ornn.abilityMobilitySummary.stoppableDashKeys.value.includes('R')
);
assert.equal(ornn.abilityMobilitySummary.hasSustainedCCImmunity.value, false);

// Fiora: W parry (0.75s, returns stun), Q stoppable dash, no sustained CC immunity
const fiora = get('Fiora');
assert.equal(fiora.abilities.W.ccProtection.kind.value, 'SPELL_PARRY');
assert.equal(fiora.abilities.W.ccProtection.windowSeconds.value, 0.75);
assert.equal(fiora.abilities.W.ccProtection.returnsStunToSource.value, true);
assert.equal(fiora.abilities.W.ccProtection.protectsAllies.value, false);
assert.deepEqual(fiora.abilityMobilitySummary.stoppableDashKeys.value, ['Q']);
assert.equal(fiora.abilityMobilitySummary.hasSustainedCCImmunity.value, false);

// K'Sante: W unstoppable charge, E/R stoppable dashes, no sustained CC immunity
const ksante = get('KSante');
assert.ok(ksante.abilities.W.mobility.kinds.value !== 'UNKNOWN' && ksante.abilities.W.mobility.kinds.value.includes('UNSTOPPABLE_CHARGE'));
assert.equal(ksante.abilities.W.mobility.interruptibleByAntiDash.value, false);
assert.equal(ksante.abilities.E.mobility.interruptibleByAntiDash.value, true);
assert.equal(ksante.abilityMobilitySummary.hasSustainedCCImmunity.value, false);

// Warwick: R unstoppable channeled charge, Q stoppable dash
const warwick = get('Warwick');
assert.ok(warwick.abilities.R.mobility.kinds.value !== 'UNKNOWN' && warwick.abilities.R.mobility.kinds.value.includes('UNSTOPPABLE_CHARGE'));
assert.equal(warwick.abilities.R.channeling.isChanneled.value, true);
assert.equal(warwick.abilityMobilitySummary.hasSustainedCCImmunity.value, false);

// Vi: R unstoppable charge, Q stoppable dash, not all dashes unstoppable
const vi = get('Vi');
assert.ok(vi.abilities.R.mobility.kinds.value !== 'UNKNOWN' && vi.abilities.R.mobility.kinds.value.includes('UNSTOPPABLE_CHARGE'));
assert.equal(vi.abilities.Q.mobility.interruptibleByAntiDash.value, true);
assert.equal(vi.abilityMobilitySummary.hasAllDashesUnstoppable.value, false);
assert.equal(vi.abilityMobilitySummary.hasSustainedCCImmunity.value, false);

// Briar: R unstoppable charge, Q/W stoppable dashes
const briar = get('Briar');
assert.ok(briar.abilities.R.mobility.kinds.value !== 'UNKNOWN' && briar.abilities.R.mobility.kinds.value.includes('UNSTOPPABLE_CHARGE'));
assert.equal(briar.abilities.W.mobility.interruptibleByAntiDash.value, true);
assert.equal(briar.abilityMobilitySummary.hasSustainedCCImmunity.value, false);

// Ambessa: R blink + unstoppable during cast, P stoppable dash
const ambessa = get('Ambessa');
assert.equal(ambessa.abilities.R.ccProtection.kind.value, 'UNSTOPPABLE_DURING_CAST');
assert.ok(ambessa.abilities.R.mobility.kinds.value !== 'UNKNOWN' && ambessa.abilities.R.mobility.kinds.value.includes('BLINK'));
assert.equal(ambessa.abilities.R.mobility.interruptibleByAntiDash.value, false);
assert.equal(ambessa.abilityMobilitySummary.hasSustainedCCImmunity.value, false);

// Olaf: R true sustained CC immunity
const olaf = get('Olaf');
assert.equal(olaf.abilities.R.ccProtection.kind.value, 'TOTAL_IMMUNITY');
assert.equal(olaf.abilityMobilitySummary.hasSustainedCCImmunity.value, true);
assert.deepEqual(olaf.abilityMobilitySummary.sustainedCCImmunityKeys.value, ['R']);

// Malphite & Sion: R unstoppable charge, all dashes unstoppable, no sustained CC immunity
const malphite = get('Malphite');
assert.ok(malphite.abilities.R.mobility.kinds.value !== 'UNKNOWN' && malphite.abilities.R.mobility.kinds.value.includes('UNSTOPPABLE_CHARGE'));
assert.equal(malphite.abilityMobilitySummary.hasAllDashesUnstoppable.value, true);
assert.equal(malphite.abilityMobilitySummary.hasSustainedCCImmunity.value, false);

const sion = get('Sion');
assert.ok(sion.abilities.R.mobility.kinds.value !== 'UNKNOWN' && sion.abilities.R.mobility.kinds.value.includes('UNSTOPPABLE_CHARGE'));
assert.equal(sion.abilities.Q.channeling.isChanneled.value, true);
assert.equal(sion.abilities.Q.channeling.canBeInterrupted.value, true);
assert.equal(sion.abilityMobilitySummary.hasAllDashesUnstoppable.value, true);
assert.equal(sion.abilityMobilitySummary.hasSustainedCCImmunity.value, false);

// Kassadin: R blink (not anti-dash interruptible), Q interrupts channel
const kassadin = get('Kassadin');
assert.ok(kassadin.abilities.R.mobility.kinds.value !== 'UNKNOWN' && kassadin.abilities.R.mobility.kinds.value.includes('BLINK'));
assert.equal(kassadin.abilities.R.mobility.interruptibleByAntiDash.value, false);
assert.equal(kassadin.abilities.Q.channeling.interruptsEnemyChannel.value, true);

// Morgana vs Sivir spell shields (ally protection separation)
const morgana = get('Morgana');
assert.equal(morgana.abilities.E.ccProtection.kind.value, 'SPELL_SHIELD');
assert.equal(morgana.abilities.E.ccProtection.protectsAllies.value, true);
assert.ok(morgana.abilityMobilitySummary.allyProtectionKeys.value !== 'UNKNOWN' && morgana.abilityMobilitySummary.allyProtectionKeys.value.includes('E'));

const sivir = get('Sivir');
assert.equal(sivir.abilities.E.ccProtection.kind.value, 'SPELL_SHIELD');
assert.equal(sivir.abilities.E.ccProtection.protectsAllies.value, false);

// Kayle / Taric vs Pantheon invulnerability/ally protection separation
const kayle = get('Kayle');
assert.equal(kayle.abilities.R.ccProtection.kind.value, 'INVULNERABILITY');
assert.equal(kayle.abilities.R.ccProtection.protectsAllies.value, true);

const taric = get('Taric');
assert.equal(taric.abilities.R.ccProtection.kind.value, 'INVULNERABILITY');
assert.equal(taric.abilities.R.ccProtection.protectsAllies.value, true);

const pantheon = get('Pantheon');
assert.equal(pantheon.abilities.E.ccProtection.protectsAllies.value, false);

// Healing vs Shielding separation (Soraka vs Janna/Lulu)
const soraka = get('Soraka');
assert.equal(soraka.survivability.allyHealing.value, true);
assert.equal(soraka.survivability.allyShielding.value, false);

const janna = get('Janna');
assert.equal(janna.survivability.allyShielding.value, true);

const lulu = get('Lulu');
assert.equal(lulu.survivability.allyShielding.value, true);

// Renata / Kindred / Zilean death delay / prevention
const renata = get('Renata');
assert.equal(renata.survivability.deathPrevention.value, true);
assert.equal(renata.abilities.W.ccProtection.protectsAllies.value, true);

const kindred = get('Kindred');
assert.equal(kindred.survivability.deathPrevention.value, true);

const zilean = get('Zilean');
assert.equal(zilean.survivability.deathPrevention.value, true);

// Viktor & Volibear sanity (no phantom unstoppable/parry/self-damage illusions)
const viktor = get('Viktor');
assert.equal(viktor.abilityMobilitySummary.hasSustainedCCImmunity.value, false);
assert.equal(viktor.crowdControlSummary.antiDashZone.value, false);
assert.equal(viktor.abilities.W.ccProtection.kind.value, 'NONE');

const volibear = get('Volibear');
assert.equal(volibear.abilityMobilitySummary.hasSustainedCCImmunity.value, false);
assert.ok(volibear.abilities.R.ccProtection.kind.value === 'UNSTOPPABLE_DURING_CAST' || volibear.abilities.R.mobility.kinds.value !== 'UNKNOWN');
pass('Ability-level mobility, CC protection, healing/shielding, and Stage 1B mechanical invariants verified');

// Corpus aggregate report
const statusTotals = { VERIFIED: 0, PARTIALLY_VERIFIED: 0, UNKNOWN: 0, CONFLICTING: 0 };
for (const ir of allIR) {
  statusTotals.VERIFIED += ir.verificationSummary.counts.VERIFIED;
  statusTotals.PARTIALLY_VERIFIED += ir.verificationSummary.counts.PARTIALLY_VERIFIED;
  statusTotals.UNKNOWN += ir.verificationSummary.counts.UNKNOWN;
  statusTotals.CONFLICTING += ir.verificationSummary.counts.CONFLICTING;
}

for (const c of checks) {
  console.log(`✓ ${c}`);
}
console.log('\nCorpus Verification Totals:', JSON.stringify(statusTotals));
console.log(`Total Conflicts Preserved: ${totalConflicts}`);
console.log(`Final Cache Stats: ${JSON.stringify(afterWarmStats)}`);
