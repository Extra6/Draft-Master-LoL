/**
 * Pruebas integrales de Inteligencia Estadística (Parche 26.23) + Composición Holística (13 dimensiones).
 *
 * Verifica:
 *  1. Sinergias residuales reales (por canal separado + expectativa aditiva + corroboración causal vs correlación).
 *  2. Protección contra muestra pequeña (n=5, 80% WR) y low-playrate outlier (<0.5% share).
 *  3. Matchup específico por rol estadísticamente sólido (n>=40) vs ruido sin muestra.
 *  4. Composición holística 13 dimensiones + simetría estricta (Mirror = 50, A vs B + B vs A = 100).
 *  5. Protección de déficit crítico (+4% WR en 5º AD / sin frontline no vence a AP / tanque necesario).
 *  6. Aislamiento estricto de parche: rechaza 26.22 y conjuntos mezclados, extrae partición 26.23.
 *  7. Picks flex dinámicos (Diana, Jayce, Quinn) con roles sin confirmar en tablero rival.
 *  8. Degradación limpia cuando no hay datos o el conjunto es rechazado (cero crashes, criterio estructural intacto).
 */

import assert from 'node:assert/strict';
import {
  TARGET_PATCH,
  evaluatePairSynergy,
  evaluateTeamEmpiricalSynergies,
  evaluateEmpiricalMatchup,
  evaluateChampionDraftPriority,
  evaluatePickBanUrgency,
  getActiveEvidenceContextInfo,
  wilsonConfidenceInterval,
  empiricalBayesShrinkage,
  playRateDamping,
  withEvidenceSnapshot,
  type LadderEvidenceSlice,
} from '../src/engines/evidence/statisticalEvidenceEngine';
import {
  buildHolisticProfile,
  analyzeHolisticInteraction,
  computePickNeedFulfillmentScore,
} from '../src/engines/composition/compInteractionEngine';
import { evaluateCompositionValue, evaluateParticipants } from '../src/utils/compositionValueEngine';
import { recommendDecision, compareCandidates } from '../src/engines/decision';
import { unconfirmedEnemyCandidatesAt } from '../src/engines/decision/evaluator';
import type { DraftState, Role } from '../src/types';

let passed = 0;
function ok(cond: boolean, msg: string) {
  assert.ok(cond, msg);
  passed++;
  console.log(`✓ ${msg}`);
}

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
function mkDraft(
  blue: [string, Role, boolean?][],
  red: [string, Role, boolean?][],
  blueBans: string[],
  redBans: string[],
  turnIndex: number,
  playerSide: 'BLUE' | 'RED' = 'BLUE'
): DraftState {
  const mkSide = (list: [string, Role, boolean?][]) => {
    const byR = new Map<Role, { cid: string; assigned: boolean }>();
    for (const [cid, role, assigned = true] of list) byR.set(role, { cid, assigned });
    return ROLES.map((role) => {
      const hit = byR.get(role);
      return {
        role,
        championId: hit ? hit.cid : null,
        isAssigned: hit ? hit.assigned : false,
      };
    });
  };
  return {
    bluePicks: mkSide(blue),
    redPicks: mkSide(red),
    blueBans,
    redBans,
    turnIndex,
    playerSide,
  } as unknown as DraftState;
}

const BB = ['Aatrox', 'Ahri', 'Akali', 'Akshan', 'Alistar'];
const RB = ['Amumu', 'Anivia', 'Annie', 'Aphelios', 'Ashe'];

// ── Primitivas estadísticas ────────────────────────────────────────────────────────────────────────────
{
  const ciSmall = wilsonConfidenceInterval(4, 5);
  const ciLarge = wilsonConfidenceInterval(65, 100);
  ok(ciSmall.width > 0.45 && ciLarge.width < 0.22, `Wilson CI refleja incertidumbre (n=5 width=${ciSmall.width.toFixed(2)}, n=100 width=${ciLarge.width.toFixed(2)})`);
  const shSmall = empiricalBayesShrinkage(4, 5, 0.5, 45);
  const shLarge = empiricalBayesShrinkage(65, 100, 0.5, 45);
  ok(shSmall < 0.56 && shLarge > 0.59, `Empirical Bayes contrae 4/5 (${(shSmall * 100).toFixed(1)}%) vs 65/100 (${(shLarge * 100).toFixed(1)}%)`);
  ok(playRateDamping(20, 10000, 0.01) < 0.35 && playRateDamping(200, 10000, 0.01) === 1, 'playRateDamping amortigua outliers <1%');
}

// ── Caso 1: Sinergia residual sólida vs expectativa aditiva vs correlación pura ──────────────────────────
{
  const slice2623: LadderEvidenceSlice = {
    meta: { games: 10000, weightedGames: 10000, patches: { '26.23': 10000 } },
    champions: {
      Jinx: { n: 1200, w: 600, roles: { ADC: 1200 }, roleWins: { ADC: 600 } },
      Lulu: { n: 1000, w: 500, roles: { SUPPORT: 1000 }, roleWins: { SUPPORT: 500 } },
      KogMaw: { n: 600, w: 300, roles: { ADC: 600 }, roleWins: { ADC: 300 } },
      Nautilus: { n: 900, w: 450, roles: { SUPPORT: 900 }, roleWins: { SUPPORT: 450 } },
      // Dos campeones con 55% individual pero cuyo par solo gana 59% (esperado logit ≈ 59.8%)
      Darius: { n: 1000, w: 550, roles: { TOP: 1000 }, roleWins: { TOP: 550 } },
      Ziggs: { n: 900, w: 495, roles: { MID: 900 }, roleWins: { MID: 495 } },
      // Correlación sin mecanismo en el canal JUNGLE+MID (ej. Karthus + Ezreal/Ziggs)
      Karthus: { n: 700, w: 350, roles: { JUNGLE: 700 }, roleWins: { JUNGLE: 350 } },
      Sivir: { n: 700, w: 350, roles: { MID: 700 }, roleWins: { MID: 350 } },
      // JUNGLE + TOP soloQ con 50%
      Nocturne: { n: 800, w: 400, roles: { JUNGLE: 800 }, roleWins: { JUNGLE: 400 } },
    },
    pairs: {
      // Sinergia causal + estadística fuerte: Jinx+Lulu (50%/50% -> esperado 50%, par gana 64/90 = 71.1%)
      'ADC+SUPPORT|Jinx|Lulu': [90, 64],
      // Par sin lift residual real: Darius+Nocturne (55%+50% -> esperado 55%, par gana 55/100)
      'TOP+JUNGLE|Darius|Nocturne': [100, 55],
      // Correlación pura en canal JUNGLE+MID sin CC ni sinergia mecánica clara (Karthus + Sivir)
      'JUNGLE+MID|Karthus|Sivir': [90, 61],
    },
    presence: {
      Jinx: [1200, 300],
      Lulu: [1000, 400],
    },
  };

  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, strictPatchOnly: true, disableProPrior: true, byPatch: { '26.23': slice2623 } }, () => {
    const synCausal = evaluatePairSynergy('ADC+SUPPORT', 'Jinx', 'Lulu');
    ok(synCausal.evidenceKind === 'CAUSAL_AND_STATISTICAL', `Jinx+Lulu clasificada como CAUSAL_AND_STATISTICAL (n=${synCausal.n}, lift=${(synCausal.residualLift * 100).toFixed(1)}%)`);
    ok(synCausal.statisticallySignificant && synCausal.compositionShift > 0.6, `Jinx+Lulu aporta shift sólido (+${synCausal.compositionShift.toFixed(2)})`);

    const synFake = evaluatePairSynergy('TOP+JUNGLE', 'Darius', 'Nocturne');
    ok(Math.abs(synFake.residualLift) < 0.015 && Math.abs(synFake.compositionShift) < 0.05, `Darius(55%)+Nocturne(50%) ganando 55% ⇒ lift residual nulo (${synFake.residualLift.toFixed(3)}), NO inventa sinergia`);

    const synCorr = evaluatePairSynergy('JUNGLE+MID', 'Karthus', 'Sivir');
    ok(synCorr.evidenceKind === 'STATISTICAL_CORRELATION_ONLY', `Karthus+Sivir marcada como STATISTICAL_CORRELATION_ONLY (sin atribuir causalidad)`);
    ok(synCorr.compositionShift <= 0.42 && synCorr.compositionShift < synCausal.compositionShift, `Correlación pura (${synCorr.compositionShift.toFixed(2)}) fuertemente atenuada frente a sinergia causal (${synCausal.compositionShift.toFixed(2)})`);

    // Verifica además impacto en recommendDecision + evidencia textual explícita
    const d = mkDraft(
      [['Ornn', 'TOP'], ['Sejuani', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC']],
      [['Renekton', 'TOP'], ['Jarvan IV', 'JUNGLE'], ['Syndra', 'MID'], ['Caitlyn', 'ADC']],
      BB, RB, 18, 'BLUE'
    );
    const cmp = compareCandidates(d, ['Lulu', 'Nautilus'], undefined, { preset: 'RAPIDO' });
    const luluOut = cmp.compared.find((c) => c.action.championId === 'Lulu')!;
    ok(Boolean(luluOut && luluOut.explanation.evidence.some((e) => e.includes('CAUSAL_AND_STATISTICAL'))), 'Explicación del pick incluye evidencia CAUSAL_AND_STATISTICAL');
    ok(Boolean(luluOut && luluOut.explanation.evidence.some((e) => e.includes('STRICT_PATCH_26_23') || e.includes('PARTITIONED_PATCH_26_23'))), 'Explicación reporta estado de parche 26.23');
  });
}

// ── Caso 2: Muestra pequeña (n=5, 80% WR) y low-playrate outlier (<0.5%) ──────────────────────────────
{
  const noisySlice: LadderEvidenceSlice = {
    meta: { games: 10000, weightedGames: 10000, patches: { '26.23': 10000 } },
    champions: {
      // 80% WR pero n=5! (< 0.05% playrate y < MIN_SOLOQ_PRIORITY_GAMES=25)
      Ivern: { n: 5, w: 4, roles: { JUNGLE: 5 }, roleWins: { JUNGLE: 4 } },
      // 65% WR pero apenas 0.25% playrate (25 de 10000)
      Skarner: { n: 25, w: 17, roles: { JUNGLE: 25 }, roleWins: { JUNGLE: 17 } },
      // Sólido: 53.5% WR en 900 partidas (9% playrate)
      Viego: { n: 900, w: 482, roles: { JUNGLE: 900 }, roleWins: { JUNGLE: 482 } },
      Renekton: { n: 800, w: 400, roles: { TOP: 800 }, roleWins: { TOP: 400 } },
      Jax: { n: 800, w: 400, roles: { TOP: 800 }, roleWins: { TOP: 400 } },
    },
    pairs: {
      'JUNGLE+MID|Ivern|Orianna': [5, 4],
    },
    lane: {
      'TOP|Jax|Renekton': [6, 5], // 5/6 = 83% pero muestra diminuta!
      'TOP|Renekton|Jax': [6, 1],
    },
  };

  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, strictPatchOnly: true, disableProPrior: true, byPatch: { '26.23': noisySlice } }, () => {
    const pTiny = evaluateChampionDraftPriority('Ivern', 'JUNGLE');
    ok(pTiny.reliabilityTier === 'INSUFFICIENT_SAMPLE' && pTiny.shrunkWinRate === null && pTiny.tierScore === null, 'Muestra n=5 (80% WR) marcada INSUFFICIENT_SAMPLE con tierScore nulo');

    const pOutlier = evaluateChampionDraftPriority('Skarner', 'JUNGLE');
    const pSolid = evaluateChampionDraftPriority('Viego', 'JUNGLE');
    ok(pOutlier.playRateDampFactor < 0.45 && (pSolid.tierScore ?? 50) > (pOutlier.tierScore ?? 0), `Outlier 0.25% playrate amortiguado (${pOutlier.playRateDampFactor.toFixed(2)}) frente a muestra sólida`);

    const mTiny = evaluateEmpiricalMatchup('TOP', 'Jax', 'Renekton');
    ok(mTiny.laneShift === 0 && mTiny.reliabilityTier === 'INSUFFICIENT_SAMPLE', 'Matchup n=6 (83% WR) produce laneShift=0 sin distorsionar');

    const pairTiny = evaluatePairSynergy('JUNGLE+MID', 'Ivern', 'Orianna');
    ok(pairTiny.compositionShift === 0 && pairTiny.reliabilityTier === 'INSUFFICIENT_SAMPLE', 'Sinergia n=5 produce compositionShift=0');
  });
}

// ── Caso 3: Matchup real en 26.23 (n >= 40) vs sin datos ─────────────────────────────────────────────────
{
  const muSlice: LadderEvidenceSlice = {
    meta: { games: 10000, weightedGames: 10000, patches: { '26.23': 10000 } },
    champions: {
      Malphite: { n: 600, w: 300, roles: { TOP: 600 }, roleWins: { TOP: 300 } },
      Jax: { n: 800, w: 400, roles: { TOP: 800 }, roleWins: { TOP: 400 } },
    },
    lane: {
      'TOP|Malphite|Jax': [80, 54], // 67.5% vs 50% baseline -> significativo en n=80
      'TOP|Jax|Malphite': [80, 26],
    },
  };

  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, strictPatchOnly: true, disableProPrior: true, byPatch: { '26.23': muSlice } }, () => {
    const ev = evaluateEmpiricalMatchup('TOP', 'Malphite', 'Jax');
    const rev = evaluateEmpiricalMatchup('TOP', 'Jax', 'Malphite');
    ok(ev.statisticallySignificant && ev.laneShift > 1.0, `Matchup TOP Malphite vs Jax (54/80) significativo con laneShift=+${ev.laneShift.toFixed(2)}`);
    ok(Math.abs(ev.laneShift + rev.laneShift) < 0.001, 'Antisimetría exacta de matchup (A vs B === -(B vs A))');
  });
}

// ── Caso 4: Composición holística 13 dimensiones + simetría estricta ─────────────────────────────────────
{
  const pokeRaw = [
    { championId: 'Jayce', role: 'TOP' as Role, roleConfirmed: true },
    { championId: 'Nidalee', role: 'JUNGLE' as Role, roleConfirmed: true },
    { championId: 'Xerath', role: 'MID' as Role, roleConfirmed: true },
    { championId: 'Ezreal', role: 'ADC' as Role, roleConfirmed: true },
    { championId: 'Karma', role: 'SUPPORT' as Role, roleConfirmed: true },
  ];
  const hardRaw = [
    { championId: 'Malphite', role: 'TOP' as Role, roleConfirmed: true },
    { championId: 'Nocturne', role: 'JUNGLE' as Role, roleConfirmed: true },
    { championId: 'Sylas', role: 'MID' as Role, roleConfirmed: true },
    { championId: 'Kai\'Sa', role: 'ADC' as Role, roleConfirmed: true },
    { championId: 'Nautilus', role: 'SUPPORT' as Role, roleConfirmed: true },
  ];
  const allAdRaw = [
    { championId: 'Darius', role: 'TOP' as Role, roleConfirmed: true },
    { championId: 'Lee Sin', role: 'JUNGLE' as Role, roleConfirmed: true },
    { championId: 'Zed', role: 'MID' as Role, roleConfirmed: true },
    { championId: 'Lucian', role: 'ADC' as Role, roleConfirmed: true },
    { championId: 'Pyke', role: 'SUPPORT' as Role, roleConfirmed: true },
  ];
  const bruiserRaw = [
    { championId: 'Jax', role: 'TOP' as Role, roleConfirmed: true },
    { championId: 'Jarvan IV', role: 'JUNGLE' as Role, roleConfirmed: true },
    { championId: 'Viktor', role: 'MID' as Role, roleConfirmed: true },
    { championId: 'Jinx', role: 'ADC' as Role, roleConfirmed: true },
    { championId: 'Lulu', role: 'SUPPORT' as Role, roleConfirmed: true },
  ];
  const zeroFrontRaw = [
    { championId: 'Teemo', role: 'TOP' as Role, roleConfirmed: true },
    { championId: 'Karthus', role: 'JUNGLE' as Role, roleConfirmed: true },
    { championId: 'Xerath', role: 'MID' as Role, roleConfirmed: true },
    { championId: 'Jinx', role: 'ADC' as Role, roleConfirmed: true },
    { championId: 'Lux', role: 'SUPPORT' as Role, roleConfirmed: true },
  ];

  const pokeFragile = evaluateParticipants(pokeRaw);
  const hardEngageDive = evaluateParticipants(hardRaw);
  const allAdBruiser = evaluateParticipants(allAdRaw);
  const bruiserEnemy = evaluateParticipants(bruiserRaw);
  const zeroFrontline = evaluateParticipants(zeroFrontRaw);

  const profPoke = buildHolisticProfile(pokeFragile, hardEngageDive);
  ok(Object.keys(profPoke.dimensions).length === 13, 'Perfil holístico calcula exactamente las 13 dimensiones');
  ok(profPoke.dimensions.frontlineDurability < 30, `Composición Poke sin tanque ni peel duro refleja baja durabilidad (${profPoke.dimensions.frontlineDurability})`);

  const interAllAd = analyzeHolisticInteraction(allAdBruiser, bruiserEnemy);
  const interZeroFront = analyzeHolisticInteraction(zeroFrontline, hardEngageDive);
  ok(interAllAd.events.some((e) => e.netShift < 0), 'Composición mono-AD vs bruisers (sin tanque) detecta penalización holística');
  ok(interZeroFront.events.some((e) => e.netShift < 0), 'Composición frágil sin frontline vs dive/engage detecta penalización holística');
  const compAllAdVsTanks = evaluateCompositionValue({ allyTeam: allAdRaw, enemyTeam: hardRaw });
  const compZeroFront = evaluateCompositionValue({ allyTeam: zeroFrontRaw, enemyTeam: hardRaw });
  ok(compAllAdVsTanks.compositionValue < 50 && compZeroFront.compositionValue < 47, `Composición mono-AD (${compAllAdVsTanks.compositionValue}) y zero-frontline (${compZeroFront.compositionValue}) caen bajo neutral en evaluación holística integral`);

  // Simetría estricta en Composition Value
  const m1 = evaluateCompositionValue({ allyTeam: pokeRaw, enemyTeam: pokeRaw });
  const m2 = evaluateCompositionValue({ allyTeam: hardRaw, enemyTeam: hardRaw });
  const fwd = evaluateCompositionValue({ allyTeam: hardRaw, enemyTeam: pokeRaw });
  const rev = evaluateCompositionValue({ allyTeam: pokeRaw, enemyTeam: hardRaw });
  ok(m1.compositionValue === 50 && m2.compositionValue === 50, `Mirror score exacto = 50 (${m1.compositionValue}, ${m2.compositionValue})`);
  ok(Math.abs(fwd.compositionValue + rev.compositionValue - 100) <= 0.1, `Antisimetría exacta Comp(A,B)+Comp(B,A)=100 (${fwd.compositionValue} + ${rev.compositionValue})`);
}

// ── Caso 5: Déficit crítico domina sobre +4% WR estadístico menor ────────────────────────────────────────
{
  const wrTrapSlice: LadderEvidenceSlice = {
    meta: { games: 10000, weightedGames: 10000, patches: { '26.23': 10000 } },
    champions: {
      // Zed con +4.5% WR estadístico en 26.23 como 5º físico sin frontline ni AP
      Zed: { n: 500, w: 273, roles: { MID: 500 }, roleWins: { MID: 273 } },
      // Orianna AP 50% WR neutro en 26.23
      Orianna: { n: 500, w: 250, roles: { MID: 500 }, roleWins: { MID: 250 } },
    },
  };

  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, strictPatchOnly: true, disableProPrior: true, byPatch: { '26.23': wrTrapSlice } }, () => {
    // Equipo full AD sin AP (Renekton TOP, Lee Sin JG, Caitlyn ADC, Pantheon SUP) necesita MID -> Orianna vs Zed (+4.6% WR)
    const allyPart = evaluateParticipants([
      { championId: 'Renekton', role: 'TOP', roleConfirmed: true },
      { championId: 'Lee Sin', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Caitlyn', role: 'ADC', roleConfirmed: true },
      { championId: 'Pantheon', role: 'SUPPORT', roleConfirmed: true },
    ]);
    const enemyPart = evaluateParticipants([
      { championId: 'Jax', role: 'TOP', roleConfirmed: true },
      { championId: 'Jarvan IV', role: 'JUNGLE', roleConfirmed: true },
      { championId: 'Viktor', role: 'MID', roleConfirmed: true },
      { championId: 'Jinx', role: 'ADC', roleConfirmed: true },
    ]);
    const nfZed = computePickNeedFulfillmentScore(allyPart, enemyPart, 'Zed', 'MID');
    const nfOri = computePickNeedFulfillmentScore(allyPart, enemyPart, 'Orianna', 'MID');
    ok(nfOri.quickAdjustment > nfZed.quickAdjustment && nfZed.guardPenalty >= 6, `Déficit crítico mono-AD penaliza a Zed (${nfZed.quickAdjustment}) vs Orianna (+${nfOri.quickAdjustment})`);

    const draftMonoAd = mkDraft(
      [['Renekton', 'TOP'], ['Lee Sin', 'JUNGLE'], ['Caitlyn', 'ADC'], ['Pantheon', 'SUPPORT']],
      [['Jax', 'TOP'], ['Jarvan IV', 'JUNGLE'], ['Viktor', 'MID'], ['Jinx', 'ADC']],
      BB, RB, 18, 'BLUE'
    );
    const cmp = compareCandidates(draftMonoAd, ['Orianna', 'Zed'], undefined, { preset: 'RAPIDO' });
    const bestCompared = cmp.compared[0];
    ok(bestCompared?.action.championId === 'Orianna', `Orianna (AP necesario, 50% WR) supera a Zed (+4.6% WR en mono-AD): ganador=${bestCompared?.action.championId}`);
  });
}

// ── Caso 6: Aislamiento estricto de parche (26.22 rechazado, mixed rechazado, byPatch 26.23 aislado) ────
{
  const stale2622: LadderEvidenceSlice = {
    meta: { games: 10000, weightedGames: 10000, patches: { '26.22': 10000 } },
    champions: {
      Ziggs: { n: 2000, w: 1300, roles: { ADC: 2000 }, roleWins: { ADC: 1300 } },
      Janna: { n: 1500, w: 950, roles: { SUPPORT: 1500 }, roleWins: { SUPPORT: 950 } },
    },
    pairs: { 'ADC+SUPPORT|Ziggs|Janna': [400, 300] },
    lane: { 'ADC|Ziggs|Jinx': [300, 220], 'ADC|Jinx|Ziggs': [300, 80] },
  };
  const fresh2623: LadderEvidenceSlice = {
    meta: { games: 8000, weightedGames: 8000, patches: { '26.23': 8000 } },
    champions: {
      Ziggs: { n: 400, w: 190, roles: { ADC: 400 }, roleWins: { ADC: 190 } },
      Janna: { n: 400, w: 200, roles: { SUPPORT: 400 }, roleWins: { SUPPORT: 200 } },
    },
    pairs: { 'ADC+SUPPORT|Ziggs|Janna': [60, 29] },
    lane: { 'ADC|Ziggs|Jinx': [80, 24], 'ADC|Jinx|Ziggs': [80, 56] },
  };

  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, strictPatchOnly: true, disableProPrior: true, ladder: stale2622 }, () => {
    const info = getActiveEvidenceContextInfo();
    const p = evaluateChampionDraftPriority('Ziggs', 'ADC');
    const mu = evaluateEmpiricalMatchup('ADC', 'Ziggs', 'Jinx');
    const syn = evaluatePairSynergy('ADC+SUPPORT', 'Ziggs', 'Janna');
    ok(info.patchStatus === 'STALE_PATCH_REJECTED' && !info.usable, `Dataset 26.22 rechazado (${info.patchStatus})`);
    ok(p.tierScore === null && mu.laneShift === 0 && syn.compositionShift === 0, 'Datos de 26.22 producen señal cero absoluta');
  });

  const mixedSlice: LadderEvidenceSlice = {
    ...stale2622,
    meta: { games: 10000, weightedGames: 10000, patches: { '26.23': 6000, '26.22': 4000 } },
  };
  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, strictPatchOnly: true, disableProPrior: true, ladder: mixedSlice }, () => {
    const info = getActiveEvidenceContextInfo();
    ok(info.patchStatus === 'MIXED_PATCH_REJECTED' && !info.usable, `Dataset mezclado sin partición rechazado (${info.patchStatus})`);
  });

  withEvidenceSnapshot({
    targetPatch: TARGET_PATCH,
    strictPatchOnly: true,
    disableProPrior: true,
    byPatch: { '26.22': stale2622, '26.23': fresh2623 },
  }, () => {
    const info = getActiveEvidenceContextInfo();
    const p = evaluateChampionDraftPriority('Ziggs', 'ADC');
    const mu = evaluateEmpiricalMatchup('ADC', 'Ziggs', 'Jinx');
    ok(info.patchStatus === 'PARTITIONED_PATCH_26_23' && info.patchVerified, 'byPatch extrae exclusivamente partición 26.23');
    ok((p.rawWinRate ?? 1) < 0.5 && mu.laneShift < 0, `Usa datos reales 26.23 (WR ${(p.rawWinRate! * 100).toFixed(1)}%), ignorando 65% WR obsoleto de 26.22`);
  });
}

// ── Caso 7: Picks flex dinámicos (Diana, Jayce, Quinn) con roles ocultos en tablero rival ────────────────
{
  const flexDraft = mkDraft(
    [['Sejuani', 'JUNGLE', true]],
    [['Diana', 'MID', false], ['Jayce', 'TOP', false], ['Quinn', 'ADC', false]],
    BB, RB, 11, 'BLUE'
  );
  const dianaJ = unconfirmedEnemyCandidatesAt(flexDraft, 'BLUE', 'JUNGLE').find((x) => x.championId === 'Diana');
  const dianaM = unconfirmedEnemyCandidatesAt(flexDraft, 'BLUE', 'MID').find((x) => x.championId === 'Diana');
  const jayceT = unconfirmedEnemyCandidatesAt(flexDraft, 'BLUE', 'TOP').find((x) => x.championId === 'Jayce');
  const jayceM = unconfirmedEnemyCandidatesAt(flexDraft, 'BLUE', 'MID').find((x) => x.championId === 'Jayce');
  const quinnT = unconfirmedEnemyCandidatesAt(flexDraft, 'BLUE', 'TOP').find((x) => x.championId === 'Quinn');
  const quinnA = unconfirmedEnemyCandidatesAt(flexDraft, 'BLUE', 'ADC').find((x) => x.championId === 'Quinn');

  ok(Boolean(dianaJ && dianaM && dianaJ.weight > 0 && dianaM.weight > 0), 'Diana conserva distribución flex multi-rol abierta (JG/MID)');
  ok(Boolean(jayceT && jayceM && jayceT.weight > 0 && jayceM.weight > 0), 'Jayce conserva distribución flex multi-rol abierta (TOP/MID)');
  ok(Boolean(quinnT && quinnA && quinnT.weight > 0 && quinnA.weight > 0), 'Quinn conserva distribución flex multi-rol abierta (TOP/ADC)');

  const flexRec = recommendDecision(flexDraft, undefined, { preset: 'RAPIDO', competitiveMode: true });
  ok(Boolean(flexRec.best && flexRec.confidence.value <= 55), `Modo Competitivo ante múltiples flex ocultos mantiene confianza acotada (${flexRec.confidence.value})`);
}

// ── Caso 8: Degradación limpia con dataset vacío / desactivado ──────────────────────────────────────────
{
  withEvidenceSnapshot({ targetPatch: TARGET_PATCH, strictPatchOnly: true, disableProPrior: true, ladder: { meta: { games: 0 }, champions: {}, lane: {} } }, () => {
    const info = getActiveEvidenceContextInfo();
    ok(info.patchStatus === 'EMPTY' && !info.usable, `Dataset vacío degradado limpiamente (${info.patchStatus})`);
    const d = mkDraft([['Ornn', 'TOP']], [['Darius', 'TOP']], BB, RB, 8, 'BLUE');
    const rep = recommendDecision(d, undefined, { preset: 'RAPIDO' });
    ok(Boolean(rep.best && rep.best.explanation.evidence.length >= 3), 'Motor estructural sigue recomendando coherentemente sin datos estadísticos');

    const urg = evaluatePickBanUrgency('Orianna', 'MID', {
      oppPicksBeforeNext: 2,
      oppBansBeforeNext: 1,
      substituteDrop: 3.5,
      rivalOpenRoles: ['MID', 'TOP'],
      rivalNeeds: [],
    });
    ok(urg.stealRiskScore >= 0.3 && Number.isFinite(urg.urgencyBonus), 'Urgencia de pick/ban funciona de forma determinista y sin NaN incluso vacío');
  });
}

console.log(`\n${passed} pruebas estadísticas y holísticas pasaron correctamente.`);
