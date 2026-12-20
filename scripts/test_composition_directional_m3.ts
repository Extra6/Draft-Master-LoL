/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Stage 2 — Milestone 3 verification suite for src/utils/compositionDirectional.ts:
 * - Zero legacy registry reads / zero hardcoded champion IDs
 * - Real consumer evaluation across unstoppable/dash/blink/anti-dash/damage/protection edge cases
 * - DraftBoardIR partial draft & UNKNOWN/CONFLICTING invariants
 * - Symmetry, permutation invariance & metamorphic relations on real consumer
 * - 7 isolated os.tmpdir() consumer mutations (all must be KILLED)
 * - AFTER-migration performance & canonical cache hit verification during minimax search
 */
process.env.DM_DISABLE_LADDER = '1';

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';

import {
  clearCanonicalCache,
  compileDraftBoardIR,
  getCanonicalCacheStats,
  getCanonicalChampionIR,
  type CanonicalChampionIR,
} from '../src/engines/canonical';
import {
  __canonicalHelpersForTest,
  directionalSection1,
  directionalSection2,
  directionalSection3,
  directionalSection4,
  directionalSection5,
  directionalSection6,
  directionalSection7,
  directionalSection8,
  type DirectionalCtx,
} from '../src/utils/compositionDirectional';
import {
  CompositionLedger,
  evaluateCompositionValue,
  evaluateParticipants,
  type EvaluatedParticipant,
} from '../src/utils/compositionValueEngine';
import { extractSideParticipants } from '../src/engines/strategicStateEngine';
import { applyAction, availableChampions, getActiveTurn, openRolesOf, resolveRoster } from '../src/engines/decision/draftModel';
import { recommendDecision } from '../src/engines/decision';
import { clearPureCaches, realizedValue } from '../src/engines/decision/evaluator';
import type { DraftState, Role } from '../src/types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

function makeDraft(
  blue: Array<[string, Role]>,
  red: Array<[string, Role]>,
  turnIndex = 20
): DraftState {
  const fill = (pairs: Array<[string, Role]>) =>
    ROLES.map(role => {
      const hit = pairs.find(([, r]) => r === role);
      return hit
        ? { championId: hit[0], role, isAssigned: true }
        : { championId: null, role, isAssigned: false };
    });
  return {
    bluePicks: fill(blue),
    redPicks: fill(red),
    blueBans: [],
    redBans: [],
    turnIndex,
    playerSide: 'BLUE',
  } as DraftState;
}

function evalDraftComp(
  blue: Array<[string, Role]>,
  red: Array<[string, Role]>,
  perspective: 'BLUE' | 'RED' = 'BLUE'
) {
  const draft = makeDraft(blue, red);
  const allyTeam = extractSideParticipants(draft, perspective);
  const enemyTeam = extractSideParticipants(draft, perspective === 'BLUE' ? 'RED' : 'BLUE');
  return evaluateCompositionValue({ allyTeam, enemyTeam, lightweight: false });
}

function runDirectWithOverrides(
  blue: Array<[string, Role]>,
  red: Array<[string, Role]>,
  canonicalById: Map<string, CanonicalChampionIR>,
  withBoard = false
) {
  const draft = makeDraft(blue, red, withBoard && (blue.length < 5 || red.length < 5) ? 6 : 20);
  const allySquad = evaluateParticipants(extractSideParticipants(draft, 'BLUE'));
  const enemySquad = evaluateParticipants(extractSideParticipants(draft, 'RED'));
  const ledger = new CompositionLedger();
  const enemySquishies = enemySquad.filter(
    b => b.cap.utility.lowMobilitySquishy || (!b.cap.isMelee && !b.cap.utility.inflatedResistancesTank)
  );
  const allySquishies = allySquad.filter(
    a => a.cap.utility.lowMobilitySquishy || (!a.cap.isMelee && !a.cap.utility.inflatedResistancesTank)
  );
  const boardIR = withBoard ? compileDraftBoardIR(draft) : undefined;
  const ctx: DirectionalCtx = {
    allySquad,
    enemySquad,
    ledger,
    allyCommittedSplitPushers: new Map(),
    enemyCommittedSplitPushers: new Map(),
    enemySquishies,
    primaryEnemyCarry: enemySquishies[0] || enemySquad[0],
    mitigateInitiation: s => s,
    allySquishies,
    primaryAllyCarry: allySquishies[0] || allySquad[0],
    antiDashCredits: new Map(),
    boardIR,
    canonicalById,
    allySide: 'BLUE',
  };
  directionalSection1(ctx);
  directionalSection2(ctx);
  directionalSection3(ctx);
  directionalSection4(ctx);
  directionalSection5(ctx);
  directionalSection6(ctx);
  directionalSection7(ctx);
  directionalSection8(ctx);
  return ledger;
}

function cloneIR(id: string): CanonicalChampionIR {
  return structuredClone(getCanonicalChampionIR(id));
}

function check(name: string, fn: () => void) {
  fn();
  console.log(`✓ ${name}`);
}

const isWorkerSubCheck = process.argv.includes('--run-assertions-only');

// ---------------------------------------------------------------------------
// 1. Source hygiene: no legacy reads, no hardcoded champions
// ---------------------------------------------------------------------------
check('compositionDirectional.ts no importa registros heredados ni hardcodea campeones', () => {
  const src = fs.readFileSync('src/utils/compositionDirectional.ts', 'utf8');
  assert.ok(!src.includes('relationshipEngine'), 'No debe importar relationshipEngine');
  assert.ok(!src.includes('abilityModels'), 'No debe importar abilityModels');
  assert.ok(!src.includes('championCapabilities'), 'No debe importar championCapabilities');
  assert.ok(!src.includes('assessCarryProtection'), 'No debe importar assessCarryProtection legado');
  assert.ok(!src.includes('isMajorTrueDamageThreat'), 'No debe importar isMajorTrueDamageThreat legado');
  assert.ok(!/\b[abp]\.cap\b|\.cap\./.test(src), 'No debe leer .cap en compositionDirectional.ts');
  assert.ok(!/\b[abp]\.prof\b|\.prof\./.test(src), 'No debe leer .prof en compositionDirectional.ts');
  assert.ok(src.includes('CanonicalChampionIR'), 'Debe consumir CanonicalChampionIR');
  assert.ok(src.includes('DraftBoardIR'), 'Debe integrar DraftBoardIR');

  // Verify no champion IDs appear inside code lines (only comments allowed)
  const codeWithoutComments = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  for (const name of ['Ornn', 'Fiora', 'Vi', 'Poppy', 'Zed', 'Kassadin', 'Sivir', 'Morgana', 'Vayne', 'Olaf', 'Udyr']) {
    assert.ok(!new RegExp(`['"\`]${name}['"\`]`).test(codeWithoutComments), `No debe hardcodear campeón '${name}' en lógica`);
  }
});

// ---------------------------------------------------------------------------
// 2. Section A: Unstoppable ability-scoped semantics in real consumer
// ---------------------------------------------------------------------------
check('Section A: Ornn, Vi, Fiora, KSante, Warwick, Briar, Ambessa conservan dashes interrumpibles frente a Poppy W / Veigar E', () => {
  const cases: Array<{ id: string; role: Role }> = [
    { id: 'Ornn', role: 'TOP' },
    { id: 'Vi', role: 'JUNGLE' },
    { id: 'Fiora', role: 'TOP' },
    { id: 'KSante', role: 'TOP' },
    { id: 'Warwick', role: 'JUNGLE' },
    { id: 'Briar', role: 'JUNGLE' },
    { id: 'Ambessa', role: 'TOP' },
  ];
  for (const c of cases) {
    const compVsPoppy = evalDraftComp(
      [
        [c.id, c.role],
        ...(c.role === 'TOP' ? [['Sejuani', 'JUNGLE'] as [string, Role]] : [['Garen', 'TOP'] as [string, Role]]),
        ['Orianna', 'MID'],
        ['Jinx', 'ADC'],
        ['Lulu', 'SUPPORT'],
      ],
      [
        ['Poppy', 'TOP'],
        ['Viego', 'JUNGLE'],
        ['Veigar', 'MID'],
        ['Ashe', 'ADC'],
        ['Braum', 'SUPPORT'],
      ]
    );
    const ids = compVsPoppy.trace.map(t => t.mechanicalEventId);
    if (c.id === 'Fiora') {
      assert.ok(
        ids.some(e => e.startsWith('PERIMETER_CROWD_CONTROL_PUNISHES_DASH_Veigar_ON_Fiora')),
        `Fiora debe ser castigada por Veigar E en sus dashes interrumpibles (eventos: ${ids.filter(i => i.includes(c.id)).join(', ')})`
      );
      // When Fiora is not committed as the sidelane split pusher (e.g. Fiora JUNGLE), Poppy W intercepts her flank dash in Section 2
      const fioraDive = evalDraftComp(
        [
          ['Garen', 'TOP'],
          ['Fiora', 'JUNGLE'],
          ['Orianna', 'MID'],
          ['Jinx', 'ADC'],
          ['Lulu', 'SUPPORT'],
        ],
        [
          ['Poppy', 'TOP'],
          ['Viego', 'JUNGLE'],
          ['Veigar', 'MID'],
          ['Ashe', 'ADC'],
          ['Braum', 'SUPPORT'],
        ]
      );
      assert.ok(
        fioraDive.trace.some(t => t.mechanicalEventId.startsWith('ANTI_DASH_SHUTS_DOWN_DIVE_Fiora_VS_Poppy')),
        'Fiora en teamfight dive debe disparar ANTI_DASH_SHUTS_DOWN_DIVE_Fiora_VS_Poppy'
      );
    } else if (c.id === 'Briar') {
      assert.ok(
        ids.some(e => (e.includes(`ANTI_DASH_`) || e.includes('PERIMETER_CROWD_CONTROL_PUNISHES_DASH_')) && e.includes('Briar')),
        `Briar debe ser castigada en sus dashes Q/W interrumpibles (eventos: ${ids.filter(i => i.includes('Briar')).join(', ')})`
      );
    } else {
      assert.ok(
        ids.some(e => e.includes(`ANTI_DASH_`) && e.includes(`${c.id}_VS_Poppy`)),
        `${c.id} debe ser interceptado por Poppy W en sus dashes interrumpibles (eventos: ${ids.filter(i => i.includes(c.id)).join(', ')})`
      );
    }
    assert.ok(
      !ids.some(e => e.startsWith(`UNSTOPPABLE_INITIATE_FORCES_FIGHT_${c.id}`)),
      `${c.id} NO debe tratarse como iniciación globalmente imparable`
    );

    const ir = getCanonicalChampionIR(c.id);
    assert.equal(__canonicalHelpersForTest.hasStoppablePhysicalDash(ir), true, `${c.id} hasStoppablePhysicalDash=true`);
    assert.equal(ir.abilityMobilitySummary.hasAllDashesUnstoppable.value, false, `${c.id} hasAllDashesUnstoppable=false`);
  }
});

check('Section A: Udyr (E imparable sin dash), Malphite/Sion (cargas imparables), Olaf (inmunidad sostenida)', () => {
  const udyrComp = evalDraftComp(
    [
      ['Udyr', 'JUNGLE'],
      ['Garen', 'TOP'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Poppy', 'TOP'],
      ['Nidalee', 'JUNGLE'],
      ['Veigar', 'MID'],
      ['Ashe', 'ADC'],
      ['Braum', 'SUPPORT'],
    ]
  );
  const udyrEvents = udyrComp.trace.map(t => t.mechanicalEventId);
  const udyrIR = getCanonicalChampionIR('Udyr');
  assert.equal(__canonicalHelpersForTest.hasStoppablePhysicalDash(udyrIR), false, 'Udyr no tiene dash físico');
  assert.equal(__canonicalHelpersForTest.hasAnyUnstoppableAbility(udyrIR), true, 'Udyr E despertada es UNSTOPPABLE_DURING_CAST');
  assert.deepEqual(udyrIR.abilities.E.mobility.kinds.value, ['SPEED_SURGE']);
  assert.ok(
    !udyrEvents.some(e => (e.includes('ANTI_DASH_') || e.includes('PERIMETER_CROWD_CONTROL_PUNISHES_DASH_')) && e.includes('Udyr')),
    'Udyr sin dash físico NO debe disparar anti-dash frente a Poppy W ni Veigar E'
  );
  assert.ok(
    !udyrEvents.some(e => e.includes('UNSTOPPABLE_INITIATE_FORCES_FIGHT_Udyr') || e.includes('UNSTOPPABLE_LINEAR_CHARGE_FORCES_FIGHT_Udyr')),
    'Udyr E (SPEED_SURGE) no debe tratarse como dash o carga imparable'
  );

  for (const chargeId of ['Malphite', 'Sion']) {
    const chComp = evalDraftComp(
      [
        [chargeId, 'TOP'],
        ['Nocturne', 'JUNGLE'],
        ['Orianna', 'MID'],
        ['Jinx', 'ADC'],
        ['Lulu', 'SUPPORT'],
      ],
      [
        ['Poppy', 'TOP'],
        ['Viego', 'JUNGLE'],
        ['Syndra', 'MID'],
        ['Ashe', 'ADC'],
        ['Nautilus', 'SUPPORT'],
      ]
    );
    const evs = chComp.trace.map(t => t.mechanicalEventId);
    assert.ok(!evs.some(e => e.includes('ANTI_DASH_') && e.includes(chargeId)), `${chargeId} carga imparable no debe ser frenada por anti-dash`);
    assert.ok(
      evs.some(e => (e.includes('UNSTOPPABLE_LINEAR_CHARGE_FORCES_FIGHT_') || e.includes('POST_IMPACT_DISPLACEMENT_RESETS_UNSTOPPABLE_CHARGE_')) && e.includes(chargeId)),
      `${chargeId} debe entrar por ruta de carga lineal imparable`
    );
  }

  const olafIR = getCanonicalChampionIR('Olaf');
  assert.equal(olafIR.abilityMobilitySummary.hasSustainedCCImmunity.value, true);
  assert.equal(__canonicalHelpersForTest.hasStoppablePhysicalDash(olafIR), false);
});

// ---------------------------------------------------------------------------
// 3. Section B: Blink vs Dash in real consumer
// ---------------------------------------------------------------------------
check('Section B: Blinks puros (Kassadin, Zed, MasterYi, Katarina, Ezreal) nunca disparan anti-dash ni stun de perímetro', () => {
  for (const blinkId of ['Kassadin', 'Zed', 'MasterYi', 'Katarina', 'Ezreal']) {
    const role: Role = blinkId === 'MasterYi' ? 'JUNGLE' : blinkId === 'Ezreal' ? 'ADC' : 'MID';
    const blue: Array<[string, Role]> = [
      ['Garen', 'TOP'],
      role === 'JUNGLE' ? ['MasterYi', 'JUNGLE'] : ['Viego', 'JUNGLE'],
      role === 'MID' ? [blinkId, 'MID'] : ['Orianna', 'MID'],
      role === 'ADC' ? ['Ezreal', 'ADC'] : ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ];
    const comp = evalDraftComp(blue, [
      ['Poppy', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Veigar', 'MID'],
      ['Ashe', 'ADC'],
      ['Braum', 'SUPPORT'],
    ]);
    const blinkEvents = comp.trace.map(t => t.mechanicalEventId).filter(id => id.includes(blinkId));
    assert.ok(
      !blinkEvents.some(e =>
        e.startsWith('ANTI_DASH_INTERRUPTS_DASH_') ||
        e.startsWith('ANTI_DASH_SHUTS_DOWN_DIVE_') ||
        e.startsWith('ANTI_DASH_INTERRUPTS_WOMBO_SETUP_') ||
        e.startsWith('PERIMETER_CROWD_CONTROL_PUNISHES_DASH_')
      ),
      `Blink puro ${blinkId} NO debe disparar eventos anti-dash (${blinkEvents.join(', ')})`
    );
  }
});

check('Section B: Kits híbridos (Viego, Leblanc, Ekko, Yone) activan anti-dash solo para su fase de dash interrumpible', () => {
  for (const hybridId of ['Viego', 'Leblanc', 'Ekko', 'Yone']) {
    const ir = getCanonicalChampionIR(hybridId);
    assert.equal(__canonicalHelpersForTest.hasBlinkAbility(ir), true, `${hybridId} conserva blink`);
    assert.equal(__canonicalHelpersForTest.hasStoppablePhysicalDash(ir), true, `${hybridId} conserva dash interrumpible`);
  }
  const comp = evalDraftComp(
    [
      ['Yone', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Ekko', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Poppy', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Veigar', 'MID'],
      ['Ashe', 'ADC'],
      ['Braum', 'SUPPORT'],
    ]
  );
  const ids = comp.trace.map(t => t.mechanicalEventId);
  assert.ok(ids.some(e => e.includes('ANTI_DASH_') && e.includes('Yone_VS_Poppy')));
  assert.ok(ids.some(e => e.includes('ANTI_DASH_') && e.includes('Viego_VS_Poppy')));
  assert.ok(ids.some(e => e.includes('ANTI_DASH_') && e.includes('Ekko_VS_Poppy')));
});

// ---------------------------------------------------------------------------
// 4. Section C: Anti-dash decay & non-duplicate credits
// ---------------------------------------------------------------------------
check('Section C: Un único anti-dash (Poppy W) aplica decaimiento [-3.5, -1.75, -1.0] sin crédito duplicado', () => {
  const comp = evalDraftComp(
    [
      ['Ornn', 'TOP'],
      ['LeeSin', 'JUNGLE'],
      ['Akali', 'MID'],
      ['Lucian', 'ADC'],
      ['Leona', 'SUPPORT'],
    ],
    [
      ['Poppy', 'TOP'],
      ['Amumu', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Braum', 'SUPPORT'],
    ]
  );
  const antiDashEvents = comp.trace.filter(
    t =>
      t.accepted &&
      (t.mechanicalEventId.startsWith('ANTI_DASH_INTERRUPTS_DASH_') ||
        t.mechanicalEventId.startsWith('ANTI_DASH_SHUTS_DOWN_DIVE_')) &&
      t.sourceChampions.includes('Poppy')
  );
  assert.ok(antiDashEvents.length >= 3, `Se esperaban >= 3 eventos anti-dash de Poppy (actual: ${antiDashEvents.length})`);
  assert.deepEqual(
    antiDashEvents.slice(0, 3).map(e => e.netShift),
    [-3.5, -1.75, -1.0]
  );
});

// ---------------------------------------------------------------------------
// 5. Section D: Damage & anti-tank separation + UNKNOWN guard + alreadyCountedTrueShred
// ---------------------------------------------------------------------------
check('Section D: Anti-tanque sostenido real vs burst vs UNKNOWN vs KSante tanque vs cero doble conteo', () => {
  for (const id of ['Vayne', 'KaiSa', 'Velkoz', 'Lillia', 'Camille']) {
    const p: EvaluatedParticipant = { championId: id, role: id === 'Camille' ? 'TOP' : id === 'Lillia' ? 'JUNGLE' : id === 'Velkoz' ? 'MID' : 'ADC' } as EvaluatedParticipant;
    assert.equal(__canonicalHelpersForTest.isCanonicalSustainedAntiTank(p, getCanonicalChampionIR(id)), true, `${id} es anti-tanque sostenido`);
  }
  for (const id of ['Veigar', 'Lux', 'Zed', 'KSante', 'Ahri']) {
    const p: EvaluatedParticipant = { championId: id, role: id === 'KSante' ? 'TOP' : 'MID' } as EvaluatedParticipant;
    assert.equal(__canonicalHelpersForTest.isCanonicalSustainedAntiTank(p, getCanonicalChampionIR(id)), false, `${id} NO es anti-tanque sostenido`);
  }
  const ahriVsOrnn = evalDraftComp(
    [
      ['Ornn', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Lux', 'MID'],
      ['Ashe', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Maokai', 'TOP'],
      ['Amumu', 'JUNGLE'],
      ['Ahri', 'MID'],
      ['Jinx', 'ADC'],
      ['Braum', 'SUPPORT'],
    ]
  );
  assert.ok(
    !ahriVsOrnn.trace.some(t => t.mechanicalEventId.startsWith('SUSTAINED_SHRED_MELTS_FRONTLINE_Ornn_VS_Ahri')),
    'Ahri con Q2 de daño verdadero puntual NO debe clasificarse como anti-tanque sostenido contra Ornn'
  );

  // Vayne vs Ornn: Section 3 credits SUSTAINED_SHRED_MELTS_FRONTLINE and Section 8 must NOT double count Vayne
  const compVayne = evalDraftComp(
    [
      ['Maokai', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Vayne', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Ornn', 'TOP'],
      ['JarvanIV', 'JUNGLE'],
      ['Lux', 'MID'],
      ['Ashe', 'ADC'],
      ['Nautilus', 'SUPPORT'],
    ]
  );
  const evs = compVayne.trace.map(t => t.mechanicalEventId);
  assert.ok(evs.some(e => e.startsWith('SUSTAINED_SHRED_MELTS_FRONTLINE_Ornn_VS_Vayne')));
  assert.ok(!evs.some(e => e.startsWith('TRUE_DAMAGE_BYPASSES_TANK_MITIGATION_Vayne_')));

  // Synthetic UNKNOWN sustainedAntiTank must NEVER promote to true
  const unknownVayne = cloneIR('Vayne');
  unknownVayne.damageProfile.sustainedAntiTank = {
    value: 'UNKNOWN',
    status: 'UNKNOWN',
    confidence: 'NONE',
    sources: [],
    notes: ['Missing sustainedAntiTank'],
  };
  const overrides = new Map<string, CanonicalChampionIR>([['Vayne', unknownVayne]]);
  const ledgerUnk = runDirectWithOverrides(
    [
      ['Ornn', 'TOP'],
      ['JarvanIV', 'JUNGLE'],
      ['Lux', 'MID'],
      ['Ashe', 'ADC'],
      ['Nautilus', 'SUPPORT'],
    ],
    [
      ['Maokai', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Vayne', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    overrides
  );
  assert.ok(
    !ledgerUnk.getAcceptedEvents().some(e => e.mechanicalEventId.includes('SUSTAINED_SHRED_MELTS_FRONTLINE_Ornn_VS_Vayne')),
    'UNKNOWN en sustainedAntiTank nunca debe promoverse a true'
  );
});

// ---------------------------------------------------------------------------
// 6. Section E: Protection vs self-defense separation
// ---------------------------------------------------------------------------
check('Section E: Morgana E / Kayle R / Taric R / Renata W protegen aliados; Sivir E / Malzahar P / Fizz E solo autoprotección', () => {
  // Sivir + Jinx vs Mordekaiser: Sivir E is self-only and must NOT block Mordekaiser R isolation onto Jinx
  const compSivir = evalDraftComp(
    [
      ['Sivir', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Mordekaiser', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Syndra', 'MID'],
      ['Ashe', 'ADC'],
      ['Nautilus', 'SUPPORT'],
    ]
  );
  assert.ok(
    compSivir.trace.some(t => t.mechanicalEventId.startsWith('ISOLATION_BYPASSES_PEEL_Mordekaiser_VS_Jinx')),
    'Sivir E no debe proteger a Jinx frente a Mordekaiser R'
  );

  // Morgana + Jinx vs Mordekaiser: Morgana E protects allies and blocks isolation
  const compMorg = evalDraftComp(
    [
      ['Garen', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Morgana', 'SUPPORT'],
    ],
    [
      ['Mordekaiser', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Syndra', 'MID'],
      ['Ashe', 'ADC'],
      ['Nautilus', 'SUPPORT'],
    ]
  );
  assert.ok(
    !compMorg.trace.some(t => t.mechanicalEventId.startsWith('ISOLATION_BYPASSES_PEEL_Mordekaiser_VS_Jinx')),
    'Morgana E sí puede proteger a Jinx del aislamiento de Mordekaiser'
  );

  // In Section 2, Sivir / Malzahar / Fizz / Morgana never trigger ALLY_RESCUE_DENIES_DIVE_BURST (only Kayle / Taric / Renata / Zilean rescue vs physical dive), while Morgana E protects allies vs LOCKDOWN/hooks
  for (const selfId of ['Sivir', 'Malzahar', 'Fizz']) {
    const ir = getCanonicalChampionIR(selfId);
    assert.deepEqual(ir.abilityMobilitySummary.allyProtectionKeys.value, [], `${selfId} no protege aliados`);
  }
  for (const allyProtId of ['Morgana', 'Kayle', 'Taric', 'Renata']) {
    const ir = getCanonicalChampionIR(allyProtId);
    assert.ok(
      Array.isArray(ir.abilityMobilitySummary.allyProtectionKeys.value) &&
        ir.abilityMobilitySummary.allyProtectionKeys.value.length > 0,
      `${allyProtId} sí tiene habilidad de protección a aliados`
    );
  }

  // Spell shield on an initiator (never TOTAL_IMMUNITY) must not turn Section 1 dash engage into UNSTOPPABLE_INITIATE
  const ornnSpellShield = cloneIR('Ornn');
  ornnSpellShield.abilityMobilitySummary.spellShieldKeys.value = ['W'];
  ornnSpellShield.abilities.W.ccProtection.kind.value = 'SPELL_SHIELD';
  const ledgerSS = runDirectWithOverrides(
    [
      ['Ornn', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Poppy', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Syndra', 'MID'],
      ['Ashe', 'ADC'],
      ['Braum', 'SUPPORT'],
    ],
    new Map([['Ornn', ornnSpellShield]])
  );
  assert.ok(
    !ledgerSS.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('UNSTOPPABLE_INITIATE_FORCES_FIGHT_Ornn')),
    'Un spell shield puntual nunca debe convertirse en inmunidad sostenida en Sección 1'
  );
  assert.ok(
    ledgerSS.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('ANTI_DASH_INTERRUPTS_DASH_Ornn_VS_Poppy')),
    'Ornn con spell shield puntual sigue siendo interrumpible en sus dashes reales por Poppy W'
  );
});

// ---------------------------------------------------------------------------
// 7. DraftBoardIR partial draft & UNKNOWN / CONFLICTING uncertainty invariants
// ---------------------------------------------------------------------------
check('DraftBoardIR: slots vacíos / roles inciertos nunca prueban ausencia de carry a distancia en Sección 4', () => {
  // Complete 5v5 all-melee opponent -> RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION fires
  const completeLedger = runDirectWithOverrides(
    [
      ['Garen', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Ornn', 'TOP'],
      ['LeeSin', 'JUNGLE'],
      ['Zed', 'MID'],
      ['Yasuo', 'ADC'],
      ['Nautilus', 'SUPPORT'],
    ],
    new Map(),
    true
  );
  assert.ok(
    completeLedger.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION_'))
  );

  // Partial draft with open ADC/MID slots on RED -> must NOT infer all-melee formation
  const partialLedger = runDirectWithOverrides(
    [
      ['Garen', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Ornn', 'TOP'],
      ['LeeSin', 'JUNGLE'],
      ['Nautilus', 'SUPPORT'],
    ],
    new Map(),
    true
  );
  assert.ok(
    !partialLedger.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION_')),
    'Draft parcial con slots vacíos no puede probar ausencia de carry a distancia'
  );

  // Production path: evaluateCompositionValue + realizedValue MUST forward DraftBoardIR (no fallback to enemySquad.length < 5)
  // Case 1: 5v5 where RED has unconfirmed flex Ezreal (isAssigned=false, role=ADC) -> evaluateParticipants converts role to UNKNOWN,
  // but forwarded DraftBoardIR preserves Ezreal's plausibleRoles=['ADC','MID'], preventing false RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION.
  const flexDraft: DraftState = {
    bluePicks: [
      { championId: 'Garen', role: 'TOP', isAssigned: true },
      { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
      { championId: 'Orianna', role: 'MID', isAssigned: true },
      { championId: 'Jinx', role: 'ADC', isAssigned: true },
      { championId: 'Lulu', role: 'SUPPORT', isAssigned: true },
    ],
    redPicks: [
      { championId: 'Ornn', role: 'TOP', isAssigned: true },
      { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true },
      { championId: 'Zed', role: 'MID', isAssigned: true },
      { championId: 'Ezreal', role: 'ADC', isAssigned: false },
      { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true },
    ],
    blueBans: [],
    redBans: [],
    turnIndex: 20,
    playerSide: 'BLUE',
  } as DraftState;

  clearPureCaches();
  const flexBlue = extractSideParticipants(flexDraft, 'BLUE');
  const flexRed = extractSideParticipants(flexDraft, 'RED');
  const prodFlexEval = evaluateCompositionValue({
    allyTeam: flexBlue,
    enemyTeam: flexRed,
    draft: flexDraft,
    allySide: 'BLUE',
  });
  assert.ok(
    !prodFlexEval.trace.some(t => t.accepted && t.mechanicalEventId.startsWith('RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION_')),
    'Con DraftBoardIR propagado desde evaluateCompositionValue, Ezreal flex sin rol confirmado cubre carry a distancia y NO dispara all-melee kite'
  );
  // Same check without passing explicit draft/boardIR (synthetic boardIR path in compositionValueEngine)
  const synthFlexEval = evaluateCompositionValue({ allyTeam: flexBlue, enemyTeam: flexRed });
  assert.ok(
    !synthFlexEval.trace.some(t => t.accepted && t.mechanicalEventId.startsWith('RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION_')),
    'Con roleConfirmed=false sin draft explícito, compositionValueEngine sintetiza DraftBoardIR e impide all-melee kite falso'
  );

  // Also verify via realizedValue(flexDraft, 'BLUE') strictly vs confirmed melee Talon in same slot
  const meleeDraft = structuredClone(flexDraft);
  meleeDraft.redPicks[3] = { championId: 'Talon', role: 'ADC', isAssigned: true };
  const rvFlex = realizedValue(flexDraft, 'BLUE');
  const rvMelee = realizedValue(meleeDraft, 'BLUE');
  const meleeEval = evaluateCompositionValue({
    allyTeam: extractSideParticipants(meleeDraft, 'BLUE'),
    enemyTeam: extractSideParticipants(meleeDraft, 'RED'),
    draft: meleeDraft,
    allySide: 'BLUE',
  });
  assert.ok(
    meleeEval.trace.some(t => t.accepted && t.mechanicalEventId.startsWith('RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION_')),
    'Con formación all-melee confirmada (Talon ADC), RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION sí debe dispararse'
  );
  assert.ok(
    rvFlex.comp < rvMelee.comp,
    `realizedValue debe valorar más al equipo rojo con flex Ezreal (${rvFlex.comp}) que con all-melee Talon (${rvMelee.comp})`
  );

  // Case 2: Partial 5v3 draft via evaluateCompositionValue where RED filled MID/ADC melee (Zed, Yasuo) + 2 open slots (JUNGLE, SUPPORT)
  const partialOpenSlotsDraft = makeDraft(
    [
      ['Garen', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Ornn', 'TOP'],
      ['Zed', 'MID'],
      ['Yasuo', 'ADC'],
    ],
    14
  );
  const prodPartialEval = evaluateCompositionValue({
    allyTeam: extractSideParticipants(partialOpenSlotsDraft, 'BLUE'),
    enemyTeam: extractSideParticipants(partialOpenSlotsDraft, 'RED'),
    draft: partialOpenSlotsDraft,
    allySide: 'BLUE',
  });
  assert.ok(
    !prodPartialEval.trace.some(t => t.accepted && t.mechanicalEventId.startsWith('RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION_')),
    'Con slots vacíos en JUNGLE/SUPPORT, DraftBoardIR prohíbe inferir all-melee en evaluateCompositionValue'
  );
});

check('Invariante por habilidad Soraka R / Milio R / Bard R (global heal vs cleanse vs estasis)', () => {
  const sorakaIR = getCanonicalChampionIR('Soraka');
  assert.deepEqual(sorakaIR.abilityMobilitySummary.allyProtectionKeys.value, [], 'Soraka R (GLOBAL_TEAM_HEAL) no es rescate/escudo aliado');
  assert.equal(__canonicalHelpersForTest.hasAllyDiveRescueAbility(sorakaIR), false);
  assert.equal(sorakaIR.survivability.allyRescue.value, false, 'Soraka R no es rescate de emergencia anti-dive');

  const milioIR = getCanonicalChampionIR('Milio');
  assert.deepEqual(milioIR.abilityMobilitySummary.allyProtectionKeys.value, ['R'], 'Milio R es cleanse aliado');
  assert.equal(__canonicalHelpersForTest.isCanonicalPeeler(milioIR), true, 'Milio R califica en isCanonicalPeeler por CLEANSE a aliados');
  assert.equal(__canonicalHelpersForTest.hasAllyDiveRescueAbility(milioIR), false, 'Milio R CLEANSE no mitiga daño letal de dive ni destierro');

  const bardIR = getCanonicalChampionIR('Bard');
  assert.equal(bardIR.abilities.R.ccProtection.kind.value, 'INVULNERABILITY', 'Bard R Estasis debe clasificarse como INVULNERABILITY');
  assert.deepEqual(bardIR.abilityMobilitySummary.invulnerabilityKeys.value, ['R'], 'Bard R debe figurar en invulnerabilityKeys');
});

check('Invariante UNKNOWN / CONFLICTING sintético vía ctx.canonicalById sin coerción falsa', () => {
  const ornnUnk = cloneIR('Ornn');
  ornnUnk.abilityMobilitySummary.stoppableDashKeys = { value: 'UNKNOWN', status: 'UNKNOWN', confidence: 'NONE', sources: [] };
  ornnUnk.abilityMobilitySummary.hasAnyStoppableDash = { value: 'UNKNOWN', status: 'UNKNOWN', confidence: 'NONE', sources: [] };
  ornnUnk.crowdControlSummary.antiDashZone = { value: 'UNKNOWN', status: 'UNKNOWN', confidence: 'NONE', sources: [] };
  assert.equal(__canonicalHelpersForTest.hasStoppablePhysicalDash(ornnUnk), false);

  const ledger = runDirectWithOverrides(
    [
      ['Ornn', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Poppy', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Veigar', 'MID'],
      ['Ashe', 'ADC'],
      ['Braum', 'SUPPORT'],
    ],
    new Map([['Ornn', ornnUnk]])
  );
  assert.ok(
    !ledger.getAcceptedEvents().some(
      e => e.mechanicalEventId.startsWith('ANTI_DASH_') && e.mechanicalEventId.includes('Ornn_VS_Poppy')
    ),
    'UNKNOWN en movilidad/antiDash nunca debe inferir intercepción ANTI_DASH'
  );
});

// ---------------------------------------------------------------------------
// 8. Symmetry, permutation invariance & metamorphic relations on real consumer
// ---------------------------------------------------------------------------
check('Simetría Azul/Rojo (Comp(A,B)+Comp(B,A)===100, Comp(A,A)===50) e invarianza por permutación', () => {
  let seed = 20261216;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const roster = resolveRoster();

  for (let i = 0; i < 20; i++) {
    let d: DraftState = {
      bluePicks: ROLES.map(role => ({ championId: null, role, isAssigned: false })),
      redPicks: ROLES.map(role => ({ championId: null, role, isAssigned: false })),
      blueBans: [],
      redBans: [],
      turnIndex: 0,
      playerSide: 'BLUE',
    } as DraftState;
    for (let t = 0; t < 20; t++) {
      const turn = getActiveTurn(d);
      if (!turn) break;
      const c = pick(availableChampions(d, roster));
      const next =
        turn.type === 'BAN'
          ? applyAction(d, { kind: 'BAN', side: turn.side, championId: c.id })
          : applyAction(d, { kind: 'PICK', side: turn.side, championId: c.id, role: pick(openRolesOf(d, turn.side)) });
      if (!next) break;
      d = next;
    }
    const blue = extractSideParticipants(d, 'BLUE');
    const red = extractSideParticipants(d, 'RED');
    const ab = evaluateCompositionValue({ allyTeam: blue, enemyTeam: red, lightweight: true });
    const ba = evaluateCompositionValue({ allyTeam: red, enemyTeam: blue, lightweight: true });
    const aa = evaluateCompositionValue({ allyTeam: blue, enemyTeam: blue, lightweight: true });
    assert.equal(ab.compositionValue + ba.compositionValue, 100, `Simetría fallida en iteración ${i}`);
    assert.equal(aa.compositionValue, 50, `Espejo propio debe ser 50 en iteración ${i}`);

    const revBlue = [...blue].reverse();
    const revRed = [...red].reverse();
    const abRev = evaluateCompositionValue({ allyTeam: revBlue, enemyTeam: revRed, lightweight: true });
    assert.equal(abRev.compositionValue, ab.compositionValue, `Invarianza por orden de slots fallida en ${i}`);
  }
});

check('Relaciones metamórficas sobre consumidor real', () => {
  // MR1: Adding UNSTOPPABLE_DURING_CAST to unrelated Ornn Q leaves Ornn E/R stoppable by Poppy W
  const ornnMut = cloneIR('Ornn');
  ornnMut.abilities.Q.ccProtection.kind.value = 'UNSTOPPABLE_DURING_CAST';
  const l1 = runDirectWithOverrides(
    [
      ['Ornn', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Poppy', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Syndra', 'MID'],
      ['Ashe', 'ADC'],
      ['Braum', 'SUPPORT'],
    ],
    new Map([['Ornn', ornnMut]])
  );
  assert.ok(l1.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('ANTI_DASH_INTERRUPTS_DASH_Ornn_VS_Poppy')));

  // MR2: Converting Ornn's E/R dashes into pure BLINK removes anti-dash interruption
  const ornnBlink = cloneIR('Ornn');
  ornnBlink.abilityMobilitySummary.stoppableDashKeys.value = [];
  ornnBlink.abilityMobilitySummary.hasAnyStoppableDash.value = false;
  ornnBlink.abilityMobilitySummary.blinkKeys.value = ['E'];
  ornnBlink.abilities.E.mobility.kinds.value = ['BLINK'];
  ornnBlink.abilities.E.mobility.interruptibleByAntiDash.value = false;
  const l2 = runDirectWithOverrides(
    [
      ['Ornn', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Lulu', 'SUPPORT'],
    ],
    [
      ['Poppy', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Syndra', 'MID'],
      ['Ashe', 'ADC'],
      ['Braum', 'SUPPORT'],
    ],
    new Map([['Ornn', ornnBlink]])
  );
  assert.ok(!l2.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('ANTI_DASH_') && e.mechanicalEventId.includes('Ornn')));

  // MR3: Flipping protectsAllies=false on Morgana E removes ally LOCKDOWN/isolation protection (while never emitting false dive rescue vs physical burst)
  const morgNoAlly = cloneIR('Morgana');
  morgNoAlly.abilities.E.ccProtection.protectsAllies.value = false;
  morgNoAlly.abilityMobilitySummary.allyProtectionKeys.value = [];
  const lBase = runDirectWithOverrides(
    [
      ['Poppy', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Morgana', 'SUPPORT'],
    ],
    [
      ['Mordekaiser', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Syndra', 'MID'],
      ['Ashe', 'ADC'],
      ['Nautilus', 'SUPPORT'],
    ],
    new Map()
  );
  const lNoAlly = runDirectWithOverrides(
    [
      ['Poppy', 'TOP'],
      ['Sejuani', 'JUNGLE'],
      ['Orianna', 'MID'],
      ['Jinx', 'ADC'],
      ['Morgana', 'SUPPORT'],
    ],
    [
      ['Mordekaiser', 'TOP'],
      ['Viego', 'JUNGLE'],
      ['Syndra', 'MID'],
      ['Ashe', 'ADC'],
      ['Nautilus', 'SUPPORT'],
    ],
    new Map([['Morgana', morgNoAlly]])
  );
  assert.ok(!lBase.getAcceptedEvents().some(e => e.mechanicalEventId.includes('ALLY_RESCUE_DENIES_DIVE_BURST_Viego_VS_Morgana')));
  assert.ok(lBase.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('PROTECTED_HYPERCARRY_Jinx_FROM_LOCKDOWN_BY_Morgana')));
  assert.ok(!lNoAlly.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('PROTECTED_HYPERCARRY_Jinx_FROM_LOCKDOWN_BY_Morgana')));
  assert.ok(!lBase.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('ISOLATION_BYPASSES_PEEL_Mordekaiser_VS_Jinx')));
  assert.ok(lNoAlly.getAcceptedEvents().some(e => e.mechanicalEventId.startsWith('ISOLATION_BYPASSES_PEEL_Mordekaiser_VS_Jinx')));
});

if (isWorkerSubCheck) {
  process.exit(0);
}

// ---------------------------------------------------------------------------
// 9. 8 isolated os.tmpdir() consumer mutations (all must be KILLED)
// ---------------------------------------------------------------------------
interface ConsumerMutant {
  id: string;
  fileRel?: string;
  description: string;
  find: string;
  replace: string;
}

const MUTANTS: ConsumerMutant[] = [
  {
    id: 'M3_1_CHAMPION_WIDE_UNSTOPPABLE',
    description: 'Generalizar hasAnyUnstoppableAbility a todo el kit en Section 1 isUnstoppable',
    find: 'const isUnstoppable = isTrue(aMob.hasAllDashesUnstoppable) || isTrue(aMob.hasSustainedCCImmunity);',
    replace: 'const isUnstoppable = hasAnyUnstoppableAbility(aIR) || isTrue(aMob.hasSustainedCCImmunity);',
  },
  {
    id: 'M3_2_BLINK_AS_DASH',
    fileRel: 'src/engines/canonical/queryHelpers.ts',
    description: 'Tratar BLINK como dash físico interrumpible en hasStoppablePhysicalDash',
    find: 'function hasStoppablePhysicalDash(ir: CanonicalChampionIR): boolean {\n  const mob = ir.abilityMobilitySummary;',
    replace: 'function hasStoppablePhysicalDash(ir: CanonicalChampionIR): boolean {\n  if (hasBlinkAbility(ir)) return true;\n  const mob = ir.abilityMobilitySummary;',
  },
  {
    id: 'M3_3_ABILITY_SCOPE_LOSS',
    description: 'Omitir comprobación de dash interrumpible en antiDash de Sección 2 (intercepta blinks/imparables)',
    find: 'if (antiDashPeeler && diverHasStoppableDash) {',
    replace: 'if (antiDashPeeler) {',
  },
  {
    id: 'M3_4_SPELL_SHIELD_SUSTAINED_IMMUNITY',
    description: 'Equiparar spell shield propio a inmunidad sostenida en Section 1 isUnstoppable',
    find: 'const isUnstoppable = isTrue(aMob.hasAllDashesUnstoppable) || isTrue(aMob.hasSustainedCCImmunity);',
    replace: 'const isUnstoppable = isTrue(aMob.hasAllDashesUnstoppable) || isTrue(aMob.hasSustainedCCImmunity) || hasAnySpellShield(aIR);',
  },
  {
    id: 'M3_5_SELF_TO_ALLY_PEEL',
    description: 'Tratar spell shield personal como protección hacia aliados en Section 7',
    find: 'return p === hyper ? hasAnySpellShield(pIR) : hasAllySpellShield(pIR);',
    replace: 'return hasAnySpellShield(pIR);',
  },
  {
    id: 'M3_6_DUPLICATE_ANTI_DASH_CREDIT',
    description: 'Desactivar decaimiento de antiDashCredits permitiendo crédito completo repetido (-3.5)',
    find: 'const antiDashShift = ANTI_DASH_DECAY_SHIFTS[Math.min(priorAntiDashHits, ANTI_DASH_DECAY_SHIFTS.length - 1)];',
    replace: 'const antiDashShift = ANTI_DASH_DECAY_SHIFTS[0];',
  },
  {
    id: 'M3_7_TRUE_DAMAGE_AS_SUSTAINED_ANTITANK',
    description: 'Tratar cualquier dealsTrueDamage como anti-tanque sostenido ignorando sustainedAntiTank',
    find: 'return isTrue(bIR.damageProfile.sustainedAntiTank);',
    replace: 'return isTrue(bIR.damageProfile.dealsTrue);',
  },
  {
    id: 'M3_8_NO_BOARD_IR_FORWARDING',
    fileRel: 'src/utils/compositionValueEngine.ts',
    description: 'Dejar de propagar boardIR hacia DirectionalCtx en compositionValueEngine.ts',
    find: '    antiDashCredits: new Map<string, number>(),\n    boardIR,\n    allySide,',
    replace: '    antiDashCredits: new Map<string, number>(),\n    boardIR: undefined,\n    allySide,',
  },
];

function copyDirRecursive(srcDir: string, dstDir: string) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, ent.name);
    const d = path.join(dstDir, ent.name);
    if (ent.isDirectory()) {
      copyDirRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}

console.log('\n--- Running 8 Isolated Consumer Mutations (os.tmpdir) ---');
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-m3-mut-'));
try {
  copyDirRecursive(path.resolve('src'), path.join(tmpRoot, 'src'));
  copyDirRecursive(path.resolve('scripts'), path.join(tmpRoot, 'scripts'));
  fs.copyFileSync(path.resolve('tsconfig.json'), path.join(tmpRoot, 'tsconfig.json'));
  fs.symlinkSync(path.resolve('node_modules'), path.join(tmpRoot, 'node_modules'), 'dir');

  const defaultRel = path.join('src', 'utils', 'compositionDirectional.ts');
  let killed = 0;

  for (const m of MUTANTS) {
    const targetRel = m.fileRel ? path.normalize(m.fileRel) : defaultRel;
    const targetAbs = path.join(tmpRoot, targetRel);
    const origContent = fs.readFileSync(targetAbs, 'utf8');
    assert.ok(origContent.includes(m.find), `No se encontró el patrón del mutante ${m.id} en ${targetRel}`);
    const mutated = origContent.replace(m.find, m.replace);
    fs.writeFileSync(targetAbs, mutated, 'utf8');
    const t0 = performance.now();
    try {
      execFileSync(
        process.execPath,
        [path.resolve('node_modules/tsx/dist/cli.mjs'), 'scripts/test_composition_directional_m3.ts', '--run-assertions-only'],
        { cwd: tmpRoot, stdio: 'pipe', timeout: 25000 }
      );
      throw new Error(`Mutant SURVIVED: ${m.id} (${m.description})`);
    } catch (err: any) {
      if (err?.message?.startsWith('Mutant SURVIVED:')) throw err;
      killed++;
      const dt = Math.round(performance.now() - t0);
      const stderrLine = String(err?.stderr ?? '').split('\n').find(l => l.includes('AssertionError') || l.includes('Error')) || 'AssertionError';
      console.log(`✓ KILLED ${m.id} [${dt}ms] — ${m.description}\n    ${stderrLine.trim()}`);
    } finally {
      fs.writeFileSync(targetAbs, origContent, 'utf8');
    }
  }
  assert.equal(killed, MUTANTS.length, 'Los 8 mutantes del consumidor deben morir');
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// 10. AFTER Performance & Search Cache Benchmarks (identical inputs to BEFORE)
// ---------------------------------------------------------------------------
console.log('\n--- AFTER Performance & Canonical Cache Benchmarks ---');
clearCanonicalCache();

const d5 = makeDraft(
  [
    ['Ornn', 'TOP'],
    ['Vi', 'JUNGLE'],
    ['Orianna', 'MID'],
    ['Jinx', 'ADC'],
    ['Lulu', 'SUPPORT'],
  ],
  [
    ['KSante', 'TOP'],
    ['Viego', 'JUNGLE'],
    ['Veigar', 'MID'],
    ['Sivir', 'ADC'],
    ['Poppy', 'SUPPORT'],
  ]
);
const a5 = extractSideParticipants(d5, 'BLUE');
const e5 = extractSideParticipants(d5, 'RED');

const tCold0 = performance.now();
const coldRes = evaluateCompositionValue({ allyTeam: a5, enemyTeam: e5, lightweight: false });
const coldMs = +(performance.now() - tCold0).toFixed(3);

const tWarm0 = performance.now();
const warmRes = evaluateCompositionValue({ allyTeam: a5, enemyTeam: e5, lightweight: false });
const warmMs = +(performance.now() - tWarm0).toFixed(3);

const tRep0 = performance.now();
for (let i = 0; i < 100; i++) {
  evaluateCompositionValue({ allyTeam: a5, enemyTeam: e5, lightweight: true });
}
const repeated100Ms = +(performance.now() - tRep0).toFixed(3);

const d2 = makeDraft(
  [
    ['Ornn', 'TOP'],
    ['Vi', 'JUNGLE'],
  ],
  [
    ['KSante', 'TOP'],
    ['Viego', 'JUNGLE'],
  ],
  6
);
const a2 = extractSideParticipants(d2, 'BLUE');
const e2 = extractSideParticipants(d2, 'RED');
const tPart0 = performance.now();
for (let i = 0; i < 100; i++) {
  evaluateCompositionValue({ allyTeam: a2, enemyTeam: e2, lightweight: true });
}
const partial100Ms = +(performance.now() - tPart0).toFixed(3);

// Search benchmark (turnIndex=10, maxDepth=2, rootCandidates=8) + zero per-node champion recompilation check
const roster = resolveRoster();
let searchDraft: DraftState = {
  bluePicks: ROLES.map(role => ({ championId: null, role, isAssigned: false })),
  redPicks: ROLES.map(role => ({ championId: null, role, isAssigned: false })),
  blueBans: [],
  redBans: [],
  turnIndex: 0,
  playerSide: 'BLUE',
} as DraftState;
let sSeed = 20261203;
const sRnd = () => ((sSeed = (sSeed * 1664525 + 1013904223) >>> 0) / 4294967296);
for (let t = 0; t < 10; t++) {
  const turn = getActiveTurn(searchDraft)!;
  const c = availableChampions(searchDraft, roster)[Math.floor(sRnd() * 10)];
  searchDraft =
    turn.type === 'BAN'
      ? applyAction(searchDraft, { kind: 'BAN', side: turn.side, championId: c.id })!
      : applyAction(searchDraft, { kind: 'PICK', side: turn.side, championId: c.id, role: openRolesOf(searchDraft, turn.side)[0] })!;
}

// Pre-warm canonical corpus once, then verify search causes 0 additional compilations
for (const c of roster) getCanonicalChampionIR(c.id);
const statsBeforeSearch = getCanonicalCacheStats();
const tSearch0 = performance.now();
recommendDecision(searchDraft, roster, { overrides: { maxDepth: 2, rootCandidates: 8 } });
const recommendDecisionMs = +(performance.now() - tSearch0).toFixed(3);
const statsAfterSearch = getCanonicalCacheStats();

assert.equal(
  statsAfterSearch.compilations,
  statsBeforeSearch.compilations,
  'La búsqueda minimax no debe recompilar ningún CanonicalChampionIR por nodo'
);
assert.equal(warmRes.compositionValue, coldRes.compositionValue);

console.log(
  'AFTER Benchmarks:',
  JSON.stringify({
    coldMs,
    warmMs,
    repeated100Ms,
    partial100Ms,
    recommendDecisionMs,
    sampleValue: coldRes.compositionValue,
    traceLength: coldRes.trace.length,
    searchCompilationsDelta: statsAfterSearch.compilations - statsBeforeSearch.compilations,
    searchCacheHitsDelta: statsAfterSearch.hits - statsBeforeSearch.hits,
  })
);
console.log('Milestone 3 compositionDirectional verification suite OK.');
