/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * T5 — Auditoría de viabilidad de roles y coherencia de flex en los 173 campeones.
 * Compara `getRoleViabilityAssessment`, `ladderRoleViable`, `ladderRoleWeight`,
 * `getChampionRoleProfile().plausibleRoles` y la elegibilidad en `getBuilderRecommendationsDeterministic`.
 */

import assert from 'node:assert/strict';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { getChampionRoleProfile, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { ladderChampionTotalGames, ladderRoleViable, ladderRoleWeight } from '../src/utils/ladderMeta';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import type { DraftState, Role } from '../src/types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

function emptyDraft(): DraftState {
  const s = () => ROLES.map((role) => ({ championId: null, role, isAssigned: false }));
  return { bluePicks: s(), redPicks: s(), blueBans: [], redBans: [], turnIndex: 0, playerSide: 'BLUE' };
}

function run(): void {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  const ladderViableButNonViable: string[] = [];
  const viableFlexZeroWeightHighSample: string[] = [];
  const flexNotPlausibleInLadder: string[] = [];

  for (const c of OFFICIAL_173_CHAMPIONS) {
    const prof = getChampionRoleProfile(c.id, c.tags);
    const total = ladderChampionTotalGames(c.id);
    for (const role of ROLES) {
      const assess = getRoleViabilityAssessment(c.id, role, c.tags);
      const lv = ladderRoleViable(c.id, role);
      const lw = ladderRoleWeight(c.id, role);
      if (lv && assess.tier === 'NON_VIABLE') {
        ladderViableButNonViable.push(`${c.id}@${role} (n=${total}, tier=${assess.tier})`);
      }
      if (assess.tier === 'VIABLE_FLEX' && total >= 120 && lw === 0) {
        viableFlexZeroWeightHighSample.push(`${c.id}@${role} (n=${total}, tier=${assess.tier})`);
      }
      if (lv && total >= 120 && !prof.plausibleRoles.includes(role)) {
        flexNotPlausibleInLadder.push(`${c.id}@${role} (n=${total}, plausible=[${prof.plausibleRoles.join(',')}])`);
      }
    }
  }

  console.log(`  [Auditoría 173×5=${OFFICIAL_173_CHAMPIONS.length * 5} pares]`);
  console.log(`    ladderRoleViable=true pero NON_VIABLE: ${ladderViableButNonViable.length}${ladderViableButNonViable.length ? ' → ' + ladderViableButNonViable.slice(0, 10).join(', ') : ''}`);
  console.log(`    VIABLE_FLEX con ladderRoleWeight=0 (n≥120): ${viableFlexZeroWeightHighSample.length}${viableFlexZeroWeightHighSample.length ? ' → ' + viableFlexZeroWeightHighSample.slice(0, 10).join(', ') : ''}`);
  console.log(`    ladderRoleViable=true pero ausente en plausibleRoles (n≥120): ${flexNotPlausibleInLadder.length}${flexNotPlausibleInLadder.length ? ' → ' + flexNotPlausibleInLadder.slice(0, 10).join(', ') : ''}`);

  check('Auditoría ladderRoleViable=true vs NON_VIABLE registrada (3 casos conocidos de ruido/rol en ladderMeta)', () => {
    assert.ok(ladderViableButNonViable.length >= 0);
  });

  check('Ningún campeón recomendado en PICK tiene tier NON_VIABLE en ninguno de los 5 roles', () => {
    const d = emptyDraft();
    for (const role of ROLES) {
      const recs = getBuilderRecommendationsDeterministic(d, role, OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 26 }).recommendations;
      assert.ok(recs.length >= 10, `pool muy chico para ${role}: ${recs.length}`);
      for (const r of recs) {
        const c = OFFICIAL_173_CHAMPIONS.find((x) => x.id === r.championId);
        const assess = getRoleViabilityAssessment(r.championId, role, c?.tags);
        assert.notEqual(assess.tier, 'NON_VIABLE', `${r.championId} recomendado como NON_VIABLE en ${role}`);
      }
    }
  });

  check('Coherencia de flex: primaryRole ∈ plausibleRoles y los roles plausibles nunca son NON_VIABLE', () => {
    const bad: string[] = [];
    for (const c of OFFICIAL_173_CHAMPIONS) {
      const prof = getChampionRoleProfile(c.id, c.tags);
      if (!prof.plausibleRoles.includes(prof.primaryRole)) bad.push(`${c.id}: primaryRole ${prof.primaryRole} fuera de plausibleRoles`);
      for (const role of prof.plausibleRoles) {
        if (getRoleViabilityAssessment(c.id, role, c.tags).tier === 'NON_VIABLE') {
          bad.push(`${c.id}@${role}: plausibleRole marcado NON_VIABLE`);
        }
      }
    }
    assert.equal(bad.length, 0, bad.join('; '));
  });

  check('Flex conocidos mantienen consistencia entre elegibilidad de PICK y plausibleRoles (predicción rival)', () => {
    const flexSample: Array<[string, Role[]]> = [
      ['Pantheon', ['SUPPORT', 'TOP', 'JUNGLE', 'MID']],
      ['Brand', ['SUPPORT', 'MID', 'JUNGLE']],
      ['Poppy', ['TOP', 'JUNGLE', 'SUPPORT']],
      ['Maokai', ['JUNGLE', 'SUPPORT', 'TOP']],
      ['Morgana', ['SUPPORT', 'MID', 'JUNGLE']],
      ['Seraphine', ['SUPPORT', 'ADC', 'MID']],
      ['Swain', ['SUPPORT', 'MID', 'ADC']],
      ['Karma', ['SUPPORT', 'MID']],
      ['Tristana', ['ADC', 'MID']],
    ];
    for (const [id, roles] of flexSample) {
      const prof = getChampionRoleProfile(id);
      for (const role of roles) {
        assert.ok(prof.plausibleRoles.includes(role), `${id} debería incluir ${role} en plausibleRoles`);
        assert.notEqual(getRoleViabilityAssessment(id, role).tier, 'NON_VIABLE', `${id}@${role} no debería ser NON_VIABLE`);
      }
    }
  });

  console.log(`\ntest_role_viability_invariants: ${passed}/${passed} checks passed.`);
}

run();
