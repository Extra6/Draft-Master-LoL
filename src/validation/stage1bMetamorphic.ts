import assert from 'node:assert/strict';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';
import { evaluateCompositionValue } from '../utils/compositionValueEngine';
import { evaluateSoloLaneValue } from '../utils/laneValueEngine';
import { evaluateAllMechanicalInteractions } from '../utils/mechanicalInteractions';
import { getAbilityModels, evaluatePair, evaluateAbilityModelPair, scanBoardInteractions, type AbilityModel } from '../engines/interactions';
import { createEvalContext, mechanicalAssessment, mechanicalPoints, realizedValue, stateValue } from '../engines/decision/evaluator';
import { recommendDecision } from '../engines/decision';
import { createSeededRng, generateValid5v5Draft } from './stage1bProperties';
import type { Champion, DraftState } from '../types';

export interface MetamorphicRelationReport {
  id: string;
  title: string;
  expectation: string;
  casesExecuted: number;
}

export interface MetamorphicSuiteResult {
  passedCount: number;
  relations: MetamorphicRelationReport[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const byId = (id: string): Champion => {
  const c = OFFICIAL_173_CHAMPIONS.find(x => norm(x.id) === norm(id));
  assert.ok(c, `Champion not found: ${id}`);
  return c;
};

function cloneModelsWithOverride(
  models: AbilityModel[],
  transform: (m: AbilityModel) => AbilityModel
): AbilityModel[] {
  return models.map(m => transform(structuredClone(m)));
}

export function runStage1BMetamorphic(opts: { seed?: number; boardSamples?: number } = {}): MetamorphicSuiteResult {
  const seed = opts.seed ?? 20261213;
  const boardSamples = opts.boardSamples ?? 25;
  const rng = createSeededRng(seed + 77);
  const ctx = createEvalContext(OFFICIAL_173_CHAMPIONS);
  const relations: MetamorphicRelationReport[] = [];

  const runRelation = (id: string, title: string, expectation: string, fn: () => number) => {
    const casesExecuted = fn();
    relations.push({ id, title, expectation, casesExecuted });
  };

  // C1: Inversión Azul / Rojo
  runRelation(
    'C1',
    'Inversión completa Azul/Rojo en tableros y pares',
    'Al intercambiar bluePicks <-> redPicks, el valor de composición debe sumar 100, mechanicalAssessment debe invertir signo y conservar magnitud, y la perspectiva BLUE sobre el draft original debe coincidir con la perspectiva RED sobre el draft invertido.',
    () => {
      for (let i = 0; i < boardSamples; i++) {
        const { blue, red, state } = generateValid5v5Draft(rng);
        const swappedState: DraftState = {
          ...state,
          bluePicks: state.redPicks.map(p => ({ ...p })),
          redPicks: state.bluePicks.map(p => ({ ...p })),
          blueBans: [...state.redBans],
          redBans: [...state.blueBans],
          playerSide: state.playerSide === 'BLUE' ? 'RED' : 'BLUE',
        };

        const cAB = evaluateCompositionValue({ allyTeam: blue, enemyTeam: red });
        const cBA = evaluateCompositionValue({ allyTeam: red, enemyTeam: blue });
        assert.equal(cAB.compositionValue + cBA.compositionValue, 100, `C1 composition asymmetry on draft ${i}`);

        const mBlue = mechanicalAssessment(state, 'BLUE');
        const mRedOnOrig = mechanicalAssessment(state, 'RED');
        const mRedOnSwap = mechanicalAssessment(swappedState, 'RED');
        assert.ok(Math.abs(mBlue.net + mRedOnOrig.net) < 1e-6, `C1 mechanical asymmetry on draft ${i}`);
        assert.ok(Math.abs(mBlue.net - mRedOnSwap.net) < 1e-6, `C1 BLUE(orig) vs RED(swap) mismatch on draft ${i}`);

        const rvOrig = realizedValue(state, 'BLUE');
        const rvSwap = realizedValue(swappedState, 'RED');
        assert.ok(Math.abs(rvOrig.overall - rvSwap.overall) < 1e-6, `C1 realizedValue perspective mismatch on draft ${i}`);

        const svOrigBlue = stateValue(ctx, state, 'BLUE');
        const svSwapRed = stateValue(ctx, swappedState, 'RED');
        assert.ok(Math.abs(svOrigBlue - svSwapRed) < 1e-6, `C1 stateValue perspective mismatch on draft ${i}`);
      }
      // Pares aliados son simétricos y carril 1v1 conserva simetría A vs B / B vs A
      const allyPairs: Array<[string, string]> = [
        ['Yasuo', 'Malphite'],
        ['Anivia', 'Vayne'],
        ['Veigar', 'Alistar'],
        ['Kalista', 'Renata'],
      ];
      for (const [a, b] of allyPairs) {
        const pAB = evaluatePair(a, b, 'ALLY').relevant.map(x => `${x.kind}:${x.tier}:${x.weight}`).sort();
        const pBA = evaluatePair(b, a, 'ALLY').relevant.map(x => `${x.kind}:${x.tier}:${x.weight}`).sort();
        assert.deepEqual(pAB, pBA, `C1 ALLY pair symmetry failed for ${a}/${b}`);
      }
      const laneAB = evaluateSoloLaneValue({ championId: 'Gnar', role: 'TOP' }, { championId: 'Renekton', role: 'TOP' });
      const laneBA = evaluateSoloLaneValue({ championId: 'Renekton', role: 'TOP' }, { championId: 'Gnar', role: 'TOP' });
      assert.ok(Math.abs((laneAB.laneValue + laneBA.laneValue) - 100) <= 1, `C1 solo lane symmetry failed: ${laneAB.laneValue} + ${laneBA.laneValue}`);
      return boardSamples + allyPairs.length + 1;
    }
  );

  // C2: Reordenamiento de picks conservando asignación final
  runRelation(
    'C2',
    'Reordenamiento de orden de slots en tablero completo',
    'Permutar el orden en que aparecen los 5 campeones/roles ya asignados en bluePicks y redPicks no debe alterar composición, evaluación mecánica, scan de interacciones ni stateValue.',
    () => {
      for (let i = 0; i < boardSamples; i++) {
        const { blue, red, state } = generateValid5v5Draft(rng);
        const rot = (idx: number) => (idx + 2) % 5;
        const permBlue = blue.map((_, idx) => blue[rot(idx)]);
        const permRed = red.map((_, idx) => red[(idx + 3) % 5]);
        const permState: DraftState = {
          ...state,
          bluePicks: permBlue.map(p => ({ championId: p.championId, role: p.role, isAssigned: true })),
          redPicks: permRed.map(p => ({ championId: p.championId, role: p.role, isAssigned: true })),
        };

        const cOrig = evaluateCompositionValue({ allyTeam: blue, enemyTeam: red });
        const cPerm = evaluateCompositionValue({ allyTeam: permBlue, enemyTeam: permRed });
        assert.equal(cOrig.compositionValue, cPerm.compositionValue, `C2 compositionValue changed under slot permutation (${i})`);

        const mOrig = mechanicalAssessment(state, 'BLUE');
        const mPerm = mechanicalAssessment(permState, 'BLUE');
        assert.ok(Math.abs(mOrig.net - mPerm.net) < 1e-6, `C2 mechanicalAssessment changed under slot permutation (${i})`);

        const rvOrig = realizedValue(state, 'BLUE');
        const rvPerm = realizedValue(permState, 'BLUE');
        assert.ok(Math.abs(rvOrig.overall - rvPerm.overall) < 1e-6, `C2 realizedValue changed under slot permutation (${i})`);

        const svOrig = stateValue(ctx, state, 'BLUE');
        const svPerm = stateValue(ctx, permState, 'BLUE');
        assert.ok(Math.abs(svOrig - svPerm) < 1e-6, `C2 stateValue changed under slot permutation (${i})`);

        const sOrig = scanBoardInteractions(blue.map(x => x.championId), red.map(x => x.championId), { max: 30 });
        const sPerm = scanBoardInteractions(permBlue.map(x => x.championId), permRed.map(x => x.championId), { max: 30 });
        assert.equal(sOrig.strategicImportance, sPerm.strategicImportance, `C2 scanBoardInteractions strategicImportance changed (${i})`);
        assert.deepEqual(
          sOrig.relevant.map(x => x.id).sort(),
          sPerm.relevant.map(x => x.id).sort(),
          `C2 scanBoardInteractions relevant set changed (${i})`
        );
      }

      // Permutación de slots con roles no asignados (UNKNOWN/unassigned) en draft parcial
      const unassignedDraft: DraftState = {
        bluePicks: [
          { championId: 'Ornn', role: 'TOP', isAssigned: true },
          { championId: 'Viego', role: undefined, isAssigned: false },
          { championId: 'Lux', role: undefined, isAssigned: false },
          { championId: null, role: 'ADC', isAssigned: false },
          { championId: null, role: 'SUPPORT', isAssigned: false },
        ],
        redPicks: [
          { championId: 'Gnar', role: undefined, isAssigned: false },
          { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true },
          { championId: 'Sylas', role: undefined, isAssigned: false },
          { championId: null, role: 'ADC', isAssigned: false },
          { championId: null, role: 'SUPPORT', isAssigned: false },
        ],
        blueBans: [],
        redBans: [],
        turnIndex: 12,
        playerSide: 'BLUE',
      };
      const permutedUnassigned: DraftState = {
        ...unassignedDraft,
        bluePicks: [unassignedDraft.bluePicks[2], unassignedDraft.bluePicks[0], unassignedDraft.bluePicks[1], unassignedDraft.bluePicks[4], unassignedDraft.bluePicks[3]],
        redPicks: [unassignedDraft.redPicks[2], unassignedDraft.redPicks[1], unassignedDraft.redPicks[0], unassignedDraft.redPicks[3], unassignedDraft.redPicks[4]],
      };
      assert.ok(
        Math.abs(realizedValue(unassignedDraft, 'BLUE').overall - realizedValue(permutedUnassigned, 'BLUE').overall) < 1e-6,
        'C2 unassigned partial draft permutation changed realizedValue'
      );
      const recA = recommendDecision(unassignedDraft, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO', onlyRoles: ['ADC'] });
      const recB = recommendDecision(permutedUnassigned, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO', onlyRoles: ['ADC'] });
      assert.equal(recA.best?.championName, recB.best?.championName, 'C2 unassigned permutation changed best candidate');
      return boardSamples + 1;
    }
  );

  // C3: Quitar información mecánica aumenta incertidumbre / nunca emite certeza falsa
  runRelation(
    'C3',
    'Degradación de información mecánica e incertidumbre de rol',
    'Eliminar verificación cruzada de Data Dragon o degradar confianza a BAJA/NO_VERIFICADO debe degradar la capa a INFERENCIA_MECANICA, impedir tier<=2 con peso fuerte y reducir/mantener conservador el peso mecánico sin inventar certeza.',
    () => {
      const checkedPairs: Array<{ a: string; b: string; rel: 'ALLY' | 'ENEMY' }> = [
        { a: 'Yasuo', b: 'Malphite', rel: 'ALLY' },
        { a: 'Anivia', b: 'Vayne', rel: 'ALLY' },
        { a: 'Poppy', b: 'Alistar', rel: 'ENEMY' },
        { a: 'Fiora', b: 'Leona', rel: 'ENEMY' },
      ];
      let checks = 0;
      for (const { a, b, rel } of checkedPairs) {
        const maFull = getAbilityModels(a);
        const mbFull = getAbilityModels(b);
        const fullRes = evaluateAbilityModelPair(maFull, mbFull, rel);
        assert.ok(fullRes.relevant.length > 0, `C3 expected baseline interactions for ${a}/${b}`);

        // Quitar confirmación de segunda fuente y degradar confianza a BAJA + NO_VERIFICADO
        const maDegraded = cloneModelsWithOverride(maFull, m => ({
          ...m,
          layer: 'INFERENCIA_MECANICA',
          facts: m.facts.map(f => ({
            ...f,
            validation: 'NO_VERIFICADO' as const,
            confidence: 'BAJA' as const,
            source: 'DATA_DRAGON' as const,
            condition: undefined,
          })),
        }));
        const mbDegraded = cloneModelsWithOverride(mbFull, m => ({
          ...m,
          layer: 'INFERENCIA_MECANICA',
          facts: m.facts.map(f => ({
            ...f,
            validation: 'NO_VERIFICADO' as const,
            confidence: 'BAJA' as const,
            source: 'DATA_DRAGON' as const,
            condition: undefined,
          })),
        }));

        const degradedRes = evaluateAbilityModelPair(maDegraded, mbDegraded, rel);
        for (const inter of degradedRes.relevant) {
          assert.equal(inter.layer, 'INFERENCIA_MECANICA', `C3 degraded fact still claimed MECANICA_CONFIRMADA: ${inter.id}`);
          assert.ok(inter.tier >= 3, `C3 degraded evidence still produced strong tier=${inter.tier}: ${inter.id}`);
          assert.ok(inter.limitations.length > 0, `C3 degraded evidence missing explicit limitations: ${inter.id}`);
          const mp = mechanicalPoints(inter, true);
          assert.equal(mp.unverified, true, `C3 mechanicalPoints must mark unverified=true for ${inter.id}`);
          assert.ok(mp.points <= 0.3 + 1e-9, `C3 degraded mechanicalPoints exceeded 0.3: ${mp.points}`);
        }
        const bestFull = Math.max(...fullRes.relevant.map(x => mechanicalPoints(x, true).points));
        const bestDeg = degradedRes.relevant.length ? Math.max(...degradedRes.relevant.map(x => mechanicalPoints(x, true).points)) : 0;
        assert.ok(bestDeg <= bestFull + 1e-9, `C3 degrading mechanical facts must not raise interaction strength (${bestDeg} > ${bestFull})`);

        // Quitar completamente hechos de CC/desplazamiento/habilitación debe eliminar interacciones derivadas (no inventarlas)
        const maEmpty = cloneModelsWithOverride(maFull, m => ({
          ...m,
          appliesKnockup: false,
          hardCc: [],
          requiresTargetState: undefined,
          displacement: undefined,
          zone: undefined,
          selfDash: false,
          ccGuard: undefined,
        }));
        const mbEmpty = cloneModelsWithOverride(mbFull, m => ({
          ...m,
          appliesKnockup: false,
          hardCc: [],
          requiresTargetState: undefined,
          displacement: undefined,
          zone: undefined,
          selfDash: false,
          ccGuard: undefined,
        }));
        const strippedRes = evaluateAbilityModelPair(maEmpty, mbEmpty, rel);
        assert.equal(strippedRes.relevant.length, 0, `C3 stripped mechanical models must yield 0 derived interactions for ${a}/${b}`);
        checks++;
      }

      // Nivel draft: ocultar rol/compañero rival de bot lane debe reportar botHidden con spread de incertidumbre >= 0
      const baseDraft: DraftState = {
        bluePicks: [
          { championId: 'Gnar', role: 'TOP', isAssigned: true },
          { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true },
          { championId: 'Orianna', role: 'MID', isAssigned: true },
          { championId: 'Jinx', role: 'ADC', isAssigned: true },
          { championId: 'Thresh', role: 'SUPPORT', isAssigned: true },
        ],
        redPicks: [
          { championId: 'Renekton', role: 'TOP', isAssigned: true },
          { championId: 'Nidalee', role: 'JUNGLE', isAssigned: true },
          { championId: 'Syndra', role: 'MID', isAssigned: true },
          { championId: 'Caitlyn', role: 'ADC', isAssigned: true },
          { championId: null, role: 'SUPPORT', isAssigned: false },
        ],
        blueBans: [],
        redBans: [],
        turnIndex: 19,
        playerSide: 'BLUE',
      };
      const rvUncertain = realizedValue(baseDraft, 'BLUE');
      assert.ok(rvUncertain.botHidden, 'C3 partial bot lane must retain hidden partner uncertainty model (botHidden)');
      assert.ok((rvUncertain.botHidden!.spread ?? 0) > 0, 'C3 hidden bot partner must carry positive uncertainty spread');

      // Al revelar y confirmar al compañero de bot lane, desaparece botHidden (resolución de incertidumbre parcial -> completo)
      const resolvedDraft: DraftState = {
        ...baseDraft,
        redPicks: baseDraft.redPicks.map((p, idx) => idx === 4 ? { championId: 'Lulu', role: 'SUPPORT', isAssigned: true } : p),
        turnIndex: 20,
      };
      const rvResolved = realizedValue(resolvedDraft, 'BLUE');
      assert.ok(!rvResolved.botHidden || (rvResolved.botHidden.spread ?? 0) === 0, 'C3 revealed bot partner should resolve botHidden spread');
      return checks + 2;
    }
  );

  // C4: Sustitución de perfil mecánico equivalente
  runRelation(
    'C4',
    'Sustitución por perfil mecánico equivalente',
    'Sustituir una identidad manteniendo exactamente sus capacidades y hechos mecánicos conserva intactas las interacciones derivadas; sustituir entre campeones equivalentes del corpus conserva la familia mecánica esperada.',
    () => {
      const synthSwapChecks: Array<{ a: string; b: string; rel: 'ALLY' | 'ENEMY' }> = [
        { a: 'Yasuo', b: 'Malphite', rel: 'ALLY' },
        { a: 'Poppy', b: 'Alistar', rel: 'ENEMY' },
        { a: 'Vayne', b: 'Anivia', rel: 'ALLY' },
        { a: 'Sivir', b: 'Blitzcrank', rel: 'ENEMY' },
      ];
      for (const { a, b, rel } of synthSwapChecks) {
        const ma = getAbilityModels(a);
        const mb = cloneModelsWithOverride(getAbilityModels(b), m => ({ ...m, championId: `synth_${m.championId}` }));
        const orig = evaluateAbilityModelPair(ma, getAbilityModels(b), rel).relevant;
        const synth = evaluateAbilityModelPair(ma, mb, rel).relevant;
        assert.deepEqual(
          synth.map(x => [x.kind, x.tier, x.layer, x.weight]),
          orig.map(x => [x.kind, x.tier, x.layer, x.weight]),
          `C4 synthetic equivalent profile changed derived mechanical interactions for ${a}/${b}`
        );
      }

      // Sustituciones reales de equivalencia funcional sobre el corpus
      // Knockup AOE para Yasuo: Malphite <-> MonkeyKing
      const yasuoMalph = evaluatePair('Yasuo', 'Malphite', 'ALLY').relevant;
      const yasuoWukong = evaluatePair('Yasuo', 'MonkeyKing', 'ALLY').relevant;
      assert.ok(yasuoMalph.some(x => x.kind === 'HABILITACION_AEREA'), 'C4 Yasuo+Malphite baseline HABILITACION_AEREA');
      assert.ok(yasuoWukong.some(x => x.kind === 'HABILITACION_AEREA'), 'C4 Yasuo+MonkeyKing equivalent HABILITACION_AEREA');

      // Spell Shield contra hook de Blitzcrank: Sivir <-> Nocturne
      const blitzSivir = evaluateAllMechanicalInteractions(byId('Blitzcrank'), byId('Sivir'), 'ENEMY');
      const blitzNoc = evaluateAllMechanicalInteractions(byId('Blitzcrank'), byId('Nocturne'), 'ENEMY');
      assert.ok(blitzSivir.some(x => x.interactionType === 'SPELL_SHIELD_COUNTER'), 'C4 Blitzcrank vs Sivir SPELL_SHIELD_COUNTER');
      assert.ok(blitzNoc.some(x => x.interactionType === 'SPELL_SHIELD_COUNTER'), 'C4 Blitzcrank vs Nocturne SPELL_SHIELD_COUNTER');

      // Grounding contra dash: Cassiopeia <-> Singed vs Lucian
      const cassLucian = evaluateAllMechanicalInteractions(byId('Cassiopeia'), byId('Lucian'), 'ENEMY');
      const singedLucian = evaluateAllMechanicalInteractions(byId('Singed'), byId('Lucian'), 'ENEMY');
      assert.ok(cassLucian.some(x => x.interactionType === 'GROUNDING_ANTI_DASH'), 'C4 Cassiopeia vs Lucian GROUNDING_ANTI_DASH');
      assert.ok(singedLucian.some(x => x.interactionType === 'GROUNDING_ANTI_DASH'), 'C4 Singed vs Lucian GROUNDING_ANTI_DASH');

      // Interrupción de canalización sin silencio: Kassadin <-> Viktor <-> Camille vs Malzahar
      for (const icId of ['Kassadin', 'Viktor', 'Camille']) {
        const pair = evaluatePair(icId, 'Malzahar', 'ENEMY').relevant;
        assert.ok(pair.some(x => x.kind === 'INTERRUPCION_DE_CANALIZACION'), `C4 ${icId} vs Malzahar INTERRUPCION_DE_CANALIZACION`);
      }

      // Equivalencia de kits mixtos vs all-unstoppable ante Poppy W en compositionValueEngine
      const mkTeam = (topId: string, jgId: string) => [
        { championId: topId, role: 'TOP' as const, roleConfirmed: true },
        { championId: jgId, role: 'JUNGLE' as const, roleConfirmed: true },
        { championId: 'Orianna', role: 'MID' as const, roleConfirmed: true },
        { championId: 'Ashe', role: 'ADC' as const, roleConfirmed: true },
        { championId: 'Braum', role: 'SUPPORT' as const, roleConfirmed: true },
      ];
      const poppyEnemy = mkTeam('Poppy', 'Viego');
      for (const [top, jg, expMixed] of [['Malphite', 'JarvanIV', false], ['Sion', 'JarvanIV', false], ['Ornn', 'JarvanIV', true]] as const) {
        const trace = evaluateCompositionValue({ allyTeam: mkTeam(top, jg), enemyTeam: poppyEnemy }).trace ?? [];
        assert.equal(trace.some(e => e.mechanicalEventId.includes(`ANTI_DASH_INTERRUPTS_DASH_${top}`)), expMixed, `C4 ${top} unstoppable scope vs Poppy`);
      }

      return synthSwapChecks.length + 7;
    }
  );

  // C5: Perturbaciones que NO deben alterar la evaluación
  runRelation(
    'C5',
    'Perturbaciones cosméticas / irrelevantes en tableros cerrados',
    'Cambiar la lista/orden de bans en un tablero 5v5 ya completado o cambiar etiquetas cosméticas (title/image) en copias del roster no debe alterar compositionValue, mechanicalAssessment ni stateValue.',
    () => {
      let cases = 0;
      for (let i = 0; i < 15; i++) {
        const { state } = generateValid5v5Draft(rng);
        const perturbedBans: DraftState = {
          ...state,
          blueBans: ['Aatrox', 'Ahri', 'Akali', 'Braum', 'Caitlyn'],
          redBans: ['Zed', 'Zoe', 'Zyra', 'Yuumi', 'Vex'],
        };
        assert.ok(
          Math.abs(stateValue(ctx, state, 'BLUE') - stateValue(ctx, perturbedBans, 'BLUE')) < 1e-9,
          `C5 completed-draft bans altered stateValue on draft ${i}`
        );
        assert.ok(
          Math.abs(mechanicalAssessment(state, 'BLUE').net - mechanicalAssessment(perturbedBans, 'BLUE').net) < 1e-9,
          `C5 completed-draft bans altered mechanicalAssessment on draft ${i}`
        );
        cases++;
      }

      // Clonar roster cambiando campos cosméticos (title, image) sin cambiar id/stats/capacidades
      const cosmeticRoster = OFFICIAL_173_CHAMPIONS.map(c => ({
        ...c,
        title: `${c.title} [Cosmetic Variant]`,
        image: 'cosmetic-ignored.png',
      }));
      const cosmeticCtx = createEvalContext(cosmeticRoster);
      for (let i = 0; i < 10; i++) {
        const { state } = generateValid5v5Draft(rng);
        assert.ok(
          Math.abs(stateValue(ctx, state, 'BLUE') - stateValue(cosmeticCtx, state, 'BLUE')) < 1e-9,
          `C5 cosmetic roster metadata altered stateValue on draft ${i}`
        );
        cases++;
      }
      return cases;
    }
  );

  // C6: Perturbaciones dirigidas que SÍ deben alterar una interacción específica
  runRelation(
    'C6',
    'Perturbaciones mecánicas dirigidas sobre el mecanismo exacto',
    'Remover la capacidad clave (knockup para Yasuo, dash ante Poppy W, spell shield ante Blitzcrank, inmunidad CC ante Alistar, CC duro ante canalización de Malzahar) debe eliminar esa interacción específica.',
    () => {
      // 1. Knockup habilitador de Yasuo: Malphite -> Garen
      const baseYasuo = evaluatePair('Yasuo', 'Malphite', 'ALLY').relevant;
      const noKnockupYasuo = evaluatePair('Yasuo', 'Garen', 'ALLY').relevant;
      assert.ok(baseYasuo.some(x => x.kind === 'HABILITACION_AEREA'), 'C6.1 expected HABILITACION_AEREA baseline');
      assert.ok(!noKnockupYasuo.some(x => x.kind === 'HABILITACION_AEREA'), 'C6.1 Garen must not trigger HABILITACION_AEREA');

      // 2. Dash ante zona anti-dash de Poppy W: Alistar -> Lux
      const poppyDash = evaluatePair('Poppy', 'Alistar', 'ENEMY').relevant;
      const poppyNoDash = evaluatePair('Poppy', 'Lux', 'ENEMY').relevant;
      assert.ok(poppyDash.some(x => x.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO'), 'C6.2 expected Poppy vs Alistar dash intercept');
      assert.ok(!poppyNoDash.some(x => x.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO'), 'C6.2 Lux must not trigger dash intercept');

      // 3. Spell shield ante Blitzcrank: Sivir -> Ashe
      const blitzVsShield = evaluateAllMechanicalInteractions(byId('Blitzcrank'), byId('Sivir'), 'ENEMY');
      const blitzVsNoShield = evaluateAllMechanicalInteractions(byId('Blitzcrank'), byId('Ashe'), 'ENEMY');
      assert.ok(blitzVsShield.some(x => x.interactionType === 'SPELL_SHIELD_COUNTER'), 'C6.3 expected SPELL_SHIELD_COUNTER');
      assert.ok(!blitzVsNoShield.some(x => x.interactionType === 'SPELL_SHIELD_COUNTER'), 'C6.3 Ashe must not trigger SPELL_SHIELD_COUNTER');

      // 4. Total CC Immunity ante Alistar: Olaf -> Garen
      const olafVsAlistar = evaluateAllMechanicalInteractions(byId('Olaf'), byId('Alistar'), 'ENEMY');
      const garenVsAlistar = evaluateAllMechanicalInteractions(byId('Garen'), byId('Alistar'), 'ENEMY');
      assert.ok(olafVsAlistar.some(x => x.interactionType === 'CC_IMMUNITY_COUNTER' && x.advantagedChampId === 'Olaf'), 'C6.4 expected Olaf CC_IMMUNITY_COUNTER');
      assert.ok(!garenVsAlistar.some(x => x.interactionType === 'CC_IMMUNITY_COUNTER' && x.advantagedChampId === 'Garen'), 'C6.4 Garen must not trigger CC_IMMUNITY_COUNTER');

      // 5. Channel interrupt ante Malzahar R: Alistar -> Ezreal (sin hard CC), y Kassadin Q vs Lux
      const malzVsInterrupt = evaluateAllMechanicalInteractions(byId('Alistar'), byId('Malzahar'), 'ENEMY');
      const malzVsNoInterrupt = evaluateAllMechanicalInteractions(byId('Ezreal'), byId('Malzahar'), 'ENEMY');
      assert.ok(malzVsInterrupt.some(x => x.interactionType === 'CHANNEL_INTERRUPT' && x.advantagedChampId === 'Alistar'), 'C6.5 expected Alistar CHANNEL_INTERRUPT vs Malzahar');
      assert.ok(!malzVsNoInterrupt.some(x => x.interactionType === 'CHANNEL_INTERRUPT' && x.advantagedChampId === 'Ezreal'), 'C6.5 Ezreal must not trigger CHANNEL_INTERRUPT vs Malzahar');

      const kassMalz = evaluatePair('Kassadin', 'Malzahar', 'ENEMY').relevant;
      const luxMalz = evaluatePair('Lux', 'Malzahar', 'ENEMY').relevant;
      assert.ok(kassMalz.some(x => x.kind === 'INTERRUPCION_DE_CANALIZACION'), 'C6.6 expected Kassadin Q INTERRUPCION_DE_CANALIZACION');
      assert.ok(!luxMalz.some(x => x.kind === 'INTERRUPCION_DE_CANALIZACION'), 'C6.6 Lux Q root must not trigger channel interrupt');

      // 6. Desplazamiento directo (Alistar W) vs marca condicional Brittle (Ornn W) ante Veigar E
      const alistarVeigar = evaluatePair('Alistar', 'Veigar', 'ALLY').relevant;
      const ornnVeigar = evaluatePair('Ornn', 'Veigar', 'ALLY').relevant;
      assert.ok(alistarVeigar.some(x => x.kind === 'DESPLAZAMIENTO_A_BORDE'), 'C6.7 expected Alistar DESPLAZAMIENTO_A_BORDE with Veigar E');
      assert.ok(!ornnVeigar.some(x => x.kind === 'DESPLAZAMIENTO_A_BORDE' && x.abilityA.includes('(W)')), 'C6.7 Ornn W must not emit DESPLAZAMIENTO_A_BORDE');

      return 7;
    }
  );

  return { passedCount: relations.length, relations };
}
