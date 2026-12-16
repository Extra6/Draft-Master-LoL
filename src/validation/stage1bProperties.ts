import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';
import { ALL_173_ABILITY_PROFILES } from '../utils/abilityProfilesData';
import { getAbilityEffectProfile } from '../utils/abilityEffectProfiles';
import { CAPABILITY_REGISTRY, getChampionCapabilities, CANONICAL_ATTACK_RANGES } from '../utils/championCapabilities';
import { LANE_PROFILES_REGISTRY, getChampionLaneProfile } from '../utils/championLaneProfiles';
import { CHAMPION_ROLE_PROFILES, ALL_ROLES, getRoleViabilityAssessment } from '../utils/championRoles';
import { getAbilityModels, getAbilityMobilityGuardProfile } from '../engines/interactions/abilityModels';
import { evaluatePair, scanBoardInteractions } from '../engines/interactions/deriver';
import { extractFacts } from '../engines/knowledge/textFacts';
import { evaluateAllMechanicalInteractions } from '../utils/mechanicalInteractions';
import { evaluateCompositionValue, identifyTeamWinConditions } from '../utils/compositionValueEngine';
import { getDirectionalAllInShift } from '../utils/laneDirectionalShifts';
import { evaluateSoloLaneValue, evaluateDuoLaneValue } from '../utils/laneValueEngine';
import { mechanicalAssessment, mechanicalPoints, realizedValue } from '../engines/decision/evaluator';
import { recommendDecision } from '../engines/decision';
import type { DraftState, Role } from '../types';

export interface PropertySuiteResult {
  passedCount: number;
  checks: string[];
  randomDraftsChecked: number;
  pairsChecked: number;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const champById = (id: string) => {
  const found = OFFICIAL_173_CHAMPIONS.find(c => norm(c.id) === norm(id));
  assert.ok(found, `Champion not found in OFFICIAL_173_CHAMPIONS: ${id}`);
  return found;
};

/** PRNG determinista (Mulberry32) para generación reproducible de tableros válidos */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Genera un draft 5v5 válido respetando roles viables (sin repeticiones entre lados) */
export function generateValid5v5Draft(rng: () => number): {
  blue: Array<{ championId: string; role: Role; roleConfirmed: boolean }>;
  red: Array<{ championId: string; role: Role; roleConfirmed: boolean }>;
  state: DraftState;
} {
  const byRole = new Map<Role, string[]>();
  for (const r of ALL_ROLES) {
    const pool = OFFICIAL_173_CHAMPIONS
      .filter(c => {
        const tier = getRoleViabilityAssessment(c.id, r).tier;
        return tier === 'PRIMARY_STANDARD' || tier === 'VIABLE_FLEX';
      })
      .map(c => c.id);
    byRole.set(r, pool);
  }

  const used = new Set<string>();
  const pickForSide = () => ALL_ROLES.map(role => {
    const candidates = (byRole.get(role) ?? []).filter(id => !used.has(id));
    assert.ok(candidates.length > 0, `No valid candidates left for role ${role}`);
    const championId = candidates[Math.floor(rng() * candidates.length)];
    used.add(championId);
    return { championId, role, roleConfirmed: true };
  });

  const blue = pickForSide();
  const red = pickForSide();

  const state: DraftState = {
    bluePicks: blue.map(s => ({ championId: s.championId, role: s.role, isAssigned: true })),
    redPicks: red.map(s => ({ championId: s.championId, role: s.role, isAssigned: true })),
    blueBans: [],
    redBans: [],
    turnIndex: 20,
    playerSide: 'BLUE',
  };

  return { blue, red, state };
}

function assertFiniteNumber(val: unknown, label: string) {
  assert.equal(typeof val, 'number', `${label} must be number, got ${typeof val}`);
  assert.ok(Number.isFinite(val as number), `${label} must be finite, got ${val}`);
}

export function runStage1BProperties(opts: { seed?: number; randomDraftCount?: number } = {}): PropertySuiteResult {
  const seed = opts.seed ?? 20261213;
  const randomDraftCount = opts.randomDraftCount ?? 60;
  const rng = createSeededRng(seed);
  const checks: string[] = [];

  const check = (name: string, fn: () => void) => {
    fn();
    checks.push(name);
  };

  // B1: Integridad del corpus de 173 campeones
  check('B1: Integridad de los 173 campeones y correspondencia sin NaN/Infinity/IDs inválidos', () => {
    assert.equal(OFFICIAL_173_CHAMPIONS.length, 173, 'OFFICIAL_173_CHAMPIONS debe tener exactamente 173 campeones');
    const seenIds = new Set<string>();
    const ddFacts = JSON.parse(fs.readFileSync('src/data/ddragonAbilityFacts.json', 'utf8')) as {
      champions: Record<string, { key: string; abilities: Array<{ slot: string; name: string; facts: unknown[] }> }>;
    };
    const ddNorm = new Map(Object.entries(ddFacts.champions).map(([k, v]) => [norm(k), v]));

    for (const c of OFFICIAL_173_CHAMPIONS) {
      const nId = norm(c.id);
      assert.ok(nId.length > 0 && !seenIds.has(nId), `ID duplicado o vacío: ${c.id}`);
      seenIds.add(nId);

      assert.ok(ALL_173_ABILITY_PROFILES[nId], `Falta AbilityEffectProfile para ${c.id}`);
      assert.ok(CAPABILITY_REGISTRY[nId], `Falta CapabilityProfile para ${c.id}`);
      assert.ok(LANE_PROFILES_REGISTRY[nId], `Falta LaneProfile para ${c.id}`);
      assert.ok(CHAMPION_ROLE_PROFILES[nId], `Falta RoleProfile para ${c.id}`);
      assert.ok(ddNorm.has(nId), `Falta entrada Data Dragon para ${c.id}`);
      assert.ok(typeof CANONICAL_ATTACK_RANGES[nId] === 'number' && Number.isFinite(CANONICAL_ATTACK_RANGES[nId]), `attackRange inválido: ${c.id}`);

      const ddC = ddNorm.get(nId)!;
      assert.equal(ddC.abilities.length, 5, `${c.id} debe tener exactamente 5 slots (P/Q/W/E/R) en Data Dragon`);

      const cap = getChampionCapabilities(c.id);
      assertFiniteNumber(cap.attackRange, `${c.id}.attackRange`);
      assert.ok(cap.attackRange > 0 && cap.attackRange < 1000, `${c.id}.attackRange fuera de rango razonable: ${cap.attackRange}`);

      const models = getAbilityModels(c.id);
      assert.ok(models.length >= 4, `${c.id} debe construir al menos 4 modelos Q/W/E/R`);
      for (const m of models) {
        assert.ok(['P', 'Q', 'W', 'E', 'R'].includes(m.key), `Slot inválido ${m.key} en ${c.id}`);
        assert.ok(m.name && m.name.trim().length > 0, `Nombre de habilidad vacío en ${c.id}:${m.key}`);
      }
    }
  });

  // B2: Coherencia habilidad-efecto-alcance-objetivo
  check('B2: Coherencia habilidad-efecto-alcance-objetivo en los 173 campeones', () => {
    const ddFacts = JSON.parse(fs.readFileSync('src/data/ddragonAbilityFacts.json', 'utf8')) as {
      champions: Record<string, { abilities: Array<{ slot: string; range?: number[]; cooldown?: number[]; facts: Array<{ prop: string; value: string }> }> }>;
    };
    const ddNorm = new Map(Object.entries(ddFacts.champions).map(([k, v]) => [norm(k), v]));

    const rawDdFiles = new Map<string, string>();
    for (const f of fs.readdirSync('public/data/en_US/champion')) {
      if (f.endsWith('.json')) rawDdFiles.set(norm(f.replace(/\.json$/i, '')), `public/data/en_US/champion/${f}`);
    }

    for (const c of OFFICIAL_173_CHAMPIONS) {
      const nId = norm(c.id);
      const cap = getChampionCapabilities(c.id);
      const regCap = CAPABILITY_REGISTRY[nId];
      const ap = getAbilityEffectProfile(c.id, c.name);
      const lane = getChampionLaneProfile(c.id);
      const models = getAbilityModels(c.id);
      const rawPath = rawDdFiles.get(nId);
      assert.ok(rawPath, `Falta JSON oficial Data Dragon para ${c.id}`);
      const rawJson = JSON.parse(fs.readFileSync(rawPath!, 'utf8')) as { data: Record<string, { stats: { attackrange: number } }> };
      const ddAttackRange = Object.values(rawJson.data)[0]?.stats?.attackrange;

      // En LoL todos los melee tienen rango < 300 (Rakan es 300 ranged; Lillia 325 ranged; melee max <= 250)
      assert.equal(cap.attackRange < 300, cap.isMelee, `${c.id}: isMelee=${cap.isMelee} incoherente con attackRange=${cap.attackRange}`);
      assert.equal(cap.attackRange, regCap.attackRange, `${c.id}: CANONICAL_ATTACK_RANGES (${cap.attackRange}) difiere de CAPABILITY_REGISTRY (${regCap.attackRange})`);
      assert.equal(cap.attackRange, ddAttackRange, `${c.id}: attackRange (${cap.attackRange}) difiere de Data Dragon (${ddAttackRange})`);
      if (ap.pokeProfile?.hasLongRangePoke) {
        assert.ok(
          Number.isFinite(ap.pokeProfile.effectiveRange) && ap.pokeProfile.effectiveRange >= 600,
          `${c.id} pokeProfile tiene effectiveRange incoherente: ${ap.pokeProfile.effectiveRange}`
        );
      }
      assert.ok(lane.effectiveRange !== undefined, `${c.id} lane.effectiveRange requerido`);

      // Grounding nunca debe declararse como interceptor de dashes en vuelo (ANTI_DASH_ZONE sí)
      for (const m of models) {
        if (m.zone?.interceptsDashes) {
          assert.notEqual(m.key, 'P', `${c.id}:P pasiva no debe marcar interceptsDashes`);
          if (ap.antiDash && ap.antiDash.abilityKey === m.key) {
            assert.notEqual(ap.antiDash.type, 'GROUNDING', `${c.id}:${m.key} GROUNDING no debe marcar interceptsDashes`);
          }
        }
        if (m.displacement?.wallStun) {
          assert.ok(
            m.facts.some(f => ['REACTS_TO_STATES', 'REQUIRES_TARGET_STATE', 'COLLISION_STUN', 'DISPLACEMENT'].includes(f.prop) || f.prop === 'STATUS'),
            `${c.id}:${m.key} wallStun carece de respaldo de hecho`
          );
        }
        if (m.zone?.crossingStun) {
          assert.ok(m.hardCc.includes('STUN') || m.facts.some(f => f.value === 'STUN'), `${c.id}:${m.key} crossingStun debe respaldar STUN`);
        }
      }

      const ddC = ddNorm.get(nId)!;
      for (const ab of ddC.abilities) {
        if (ab.range) {
          assert.ok(ab.range.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 50000), `${c.id}:${ab.slot} range inválido`);
        }
        if (ab.cooldown) {
          assert.ok(ab.cooldown.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 600), `${c.id}:${ab.slot} cooldown inválido`);
        }
      }
    }
  });

  // B3: Separación estricta DASH vs BLINK
  check('B3: Separación estricta DASH vs BLINK (blinks puros no son interceptados por zonas anti-dash)', () => {
    const pureBlinkSlots: Array<[string, string]> = [
      ['Ezreal', 'E'], ['Katarina', 'E'], ['Kassadin', 'R'], ['MasterYi', 'Q'],
      ['Shaco', 'Q'], ['Shen', 'R'], ['TwistedFate', 'R'], ['Ambessa', 'R'],
      ['Pyke', 'R'], ['Yasuo', 'R'], ['Yone', 'R'], ['Zoe', 'R'],
      ['Evelynn', 'R'], ['Fiddlesticks', 'R'], ['Lissandra', 'E'], ['Viego', 'R'],
    ];
    for (const [id, slot] of pureBlinkSlots) {
      const m = getAbilityModels(id).find(x => x.key === slot);
      assert.ok(m, `Falta AbilityModel ${id}:${slot}`);
      assert.ok(m.facts.some(f => f.prop === 'BLINKS_SELF'), `${id}:${slot} debe registrar BLINKS_SELF`);
      assert.notEqual(m.selfDash, true, `${id}:${slot} es blink puro y NO debe marcar selfDash=true`);

      // Poppy W no puede interceptar un blink puro como Ezreal E / Katarina E / Kassadin R
      const vsPoppy = evaluatePair('Poppy', id, 'ENEMY').relevant
        .filter(i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO' && i.abilityB.includes(`(${slot})`));
      assert.equal(vsPoppy.length, 0, `Poppy W no debe interceptar el blink puro ${id}:${slot}`);
    }

    // Campeones sin dashes (solo blinks) no deben recibir ANTI_DASH_INTERRUPTS_DASH ni DISPLACEMENT_RESETS_DASH en composición
    const blinkOnlyRoster = OFFICIAL_173_CHAMPIONS.filter(c => {
      const cap = getChampionCapabilities(c.id);
      return cap.mobility.hasBlinks && !cap.mobility.hasDashes;
    });
    assert.ok(blinkOnlyRoster.length >= 4, 'Debe existir muestra suficiente de campeones solo-blink');
    for (const bc of blinkOnlyRoster) {
      const comp = evaluateCompositionValue({
        allyTeam: [
          { championId: bc.id, role: 'MID', roleConfirmed: true },
          { championId: 'Ornn', role: 'TOP', roleConfirmed: true },
          { championId: 'Sejuani', role: 'JUNGLE', roleConfirmed: true },
          { championId: 'Ashe', role: 'ADC', roleConfirmed: true },
          { championId: 'Braum', role: 'SUPPORT', roleConfirmed: true },
        ],
        enemyTeam: [
          { championId: 'Poppy', role: 'TOP', roleConfirmed: true },
          { championId: 'XinZhao', role: 'JUNGLE', roleConfirmed: true },
          { championId: 'Syndra', role: 'MID', roleConfirmed: true },
          { championId: 'Jinx', role: 'ADC', roleConfirmed: true },
          { championId: 'Janna', role: 'SUPPORT', roleConfirmed: true },
        ],
      });
      assert.ok(
        !(comp.trace ?? []).some(e => e.mechanicalEventId.includes(`ANTI_DASH_INTERRUPTS_DASH_${bc.id}`)),
        `Campeón solo-blink ${bc.id} no debe disparar ANTI_DASH_INTERRUPTS_DASH`
      );
    }

    // Contraste: Poppy W SÍ intercepta dashes confirmados (Lucian E, Alistar W, JarvanIV)
    assert.ok(evaluatePair('Poppy', 'Alistar', 'ENEMY').relevant.some(i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO'));
  });

  // B4: Separación CLEANSE vs CC_IMMUNITY / UNSTOPPABLE
  check('B4: Separación CLEANSE vs UNSTOPPABLE vs TOTAL_IMMUNITY (ningún Cleanse o Unstoppable de cast se convierte en inmunidad global a knockup/supresión)', () => {
    const cleanseChamps = ['Alistar', 'Gangplank', 'Milio'];
    const pureAirborneEnemies = ['Malphite', 'Poppy', 'XinZhao'];
    const suppressionEnemies = ['Malzahar', 'Skarner', 'Warwick'];

    for (const clId of cleanseChamps) {
      const clChamp = champById(clId);
      const clModels = getAbilityModels(clId);
      assert.ok(clModels.some(m => m.ccGuard?.mode === 'CLEANSE'), `${clId} debe tener ccGuard.mode === CLEANSE`);
      assert.ok(!clModels.some(m => m.ccGuard?.mode === 'IMMUNE'), `${clId} CLEANSE no puede promoverse a IMMUNE`);

      for (const enId of pureAirborneEnemies) {
        const rels = evaluateAllMechanicalInteractions(clChamp, champById(enId), 'ENEMY')
          .filter(r => r.advantagedChampId === clChamp.id);
        assert.ok(
          !rels.some(r => r.interactionType === 'CC_IMMUNITY_COUNTER' || r.interactionType === 'CLEANSE_COUNTER'),
          `${clId} (CLEANSE) no debe generar CC_IMMUNITY_COUNTER ni CLEANSE_COUNTER contra knockup ${enId}`
        );
      }
      for (const enId of suppressionEnemies) {
        const rels = evaluateAllMechanicalInteractions(clChamp, champById(enId), 'ENEMY')
          .filter(r => r.advantagedChampId === clChamp.id);
        assert.ok(
          !rels.some(r => r.interactionType === 'CC_IMMUNITY_COUNTER'),
          `${clId} (CLEANSE) no debe promoverse a CC_IMMUNITY_COUNTER contra ${enId}`
        );
      }
    }

    // Cast-only UNSTOPPABLE nunca es inmunidad permanente y respeta alcance por habilidad en todo el corpus (cero listas fijas)
    const castUnstoppableChamps = OFFICIAL_173_CHAMPIONS.filter(c => {
      const prof = getAbilityEffectProfile(c.id, c.name);
      const mList = getAbilityModels(c.id);
      return prof.ccImmunity?.type === 'UNSTOPPABLE_DURING_CAST' || mList.some(m => m.ccGuard?.mode === 'UNSTOPPABLE');
    });
    assert.ok(castUnstoppableChamps.length >= 4, 'Debe existir muestra amplia de campeones UNSTOPPABLE_DURING_CAST en el corpus');

    for (const uc of castUnstoppableChamps) {
      const mList = getAbilityModels(uc.id);
      const mobGuard = getAbilityMobilityGuardProfile(uc.id);
      assert.ok(mList.some(m => m.ccGuard?.mode === 'UNSTOPPABLE'), `${uc.id} debe conservar UNSTOPPABLE en su habilidad`);
      assert.ok(!mList.some(m => m.ccGuard?.mode === 'IMMUNE'), `${uc.id} UNSTOPPABLE de cast no debe ser IMMUNE total`);
      assert.ok(
        evaluatePair(uc.id, 'Malphite', 'ENEMY').relevant.every(i => i.kind !== 'INMUNIDAD_TOTAL'),
        `${uc.id} no debe emitir inmunidad total`
      );
      if (getAbilityEffectProfile(uc.id, uc.name).ccImmunity?.type === 'UNSTOPPABLE_DURING_CAST') {
        const mech = evaluateAllMechanicalInteractions(uc, champById('Alistar'), 'ENEMY');
        assert.ok(
          !mech.some(r => r.interactionType === 'CC_IMMUNITY_COUNTER'),
          `${uc.id} (UNSTOPPABLE_DURING_CAST) no debe contar como TOTAL_IMMUNITY (CC_IMMUNITY_COUNTER)`
        );
      }

      const poppyIntercepts = evaluatePair('Poppy', uc.id, 'ENEMY').relevant
        .filter(i => i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO');
      if (mobGuard.hasAllDashesUnstoppable) {
        assert.equal(mobGuard.stoppableDashKeys.length, 0, `${uc.id}: hasAllDashesUnstoppable exige 0 dashes interceptables`);
        assert.equal(poppyIntercepts.length, 0, `${uc.id}: si todos sus dashes son imparables, Poppy W no debe interceptarlo`);
      } else if (mobGuard.hasStoppableDash) {
        assert.ok(mobGuard.stoppableDashKeys.length > 0, `${uc.id}: hasStoppableDash exige stoppableDashKeys no vacío`);
        assert.ok(poppyIntercepts.length > 0, `${uc.id}: kit mixto con dashes interceptables (${mobGuard.stoppableDashKeys.join(',')}) debe ser interceptado por Poppy W`);
        for (const inter of poppyIntercepts) {
          const matchedModel = mList.find(m => inter.abilityB.includes(`(${m.key})`));
          assert.ok(matchedModel, `${uc.id}: no se pudo identificar slot de ${inter.abilityB}`);
          assert.notEqual(matchedModel.ccGuard?.mode, 'UNSTOPPABLE', `${uc.id}:${matchedModel.key} es UNSTOPPABLE y no debe ser interceptado por Poppy W`);
        }
      }
    }

    // Contraste específico de taxonomía: kit mixto (Ornn W imparable + E/R dashes, Vi R imparable + Q dash), PARRY (Fiora W + Q dash), y all-unstoppable (Malphite R, Sion R)
    assert.equal(getAbilityMobilityGuardProfile('Malphite').hasAllDashesUnstoppable, true);
    assert.equal(getAbilityMobilityGuardProfile('Sion').hasAllDashesUnstoppable, true);
    assert.equal(getAbilityMobilityGuardProfile('Ornn').hasAllDashesUnstoppable, false);
    assert.equal(getAbilityMobilityGuardProfile('Ornn').hasStoppableDash, true);
    assert.equal(getAbilityMobilityGuardProfile('Vi').hasAllDashesUnstoppable, false);
    assert.equal(getAbilityMobilityGuardProfile('Vi').hasStoppableDash, true);
    assert.equal(getAbilityMobilityGuardProfile('Fiora').hasAllDashesUnstoppable, false);
    assert.equal(getAbilityMobilityGuardProfile('Fiora').hasStoppableDash, true);

    // TOTAL_IMMUNITY real (Olaf R) sí contrarresta knockup/CC
    const olafAlistar = evaluateAllMechanicalInteractions(champById('Olaf'), champById('Alistar'), 'ENEMY');
    assert.ok(olafAlistar.some(r => r.interactionType === 'CC_IMMUNITY_COUNTER'), 'Olaf TOTAL_IMMUNITY debe contrarrestar CC duro');
  });

  // B5: Separación CURACIÓN vs ESCUDO y SHIELD_BREAK
  check('B5: Separación estricta CURACIÓN vs ESCUDO (spell shields y escudos distintos de curación)', () => {
    const pureShieldNoHeal = ['Janna', 'Lulu', 'Karma', 'Orianna', 'Shen']; // Note: Janna R heals, Karma RW heals self, Shen no heal
    void pureShieldNoHeal;
    // Ninguna habilidad con <healing> exclusivamente (Soraka W/R) puede recibir ccGuard SPELL_SHIELD ni hasPassiveShield por curar
    for (const healerId of ['Soraka']) {
      const models = getAbilityModels(healerId);
      assert.ok(models.every(m => m.ccGuard?.mode !== 'SPELL_SHIELD'), `${healerId} curación no es SPELL_SHIELD`);
      assert.equal(getChampionCapabilities(healerId).defensive.hasSpellShield, false);
    }
    // Shield-break (Blitzcrank, Renekton, Rell) NO debe activar SHIELD_SHATTER_COUNTER contra curadores puros sin escudos de kit
    for (const breakerId of ['Blitzcrank', 'Renekton', 'Rell']) {
      for (const healerId of ['Soraka', 'Vladimir', 'Aatrox', 'Warwick', 'Zac']) {
        const vsHealer = evaluateAllMechanicalInteractions(champById(breakerId), champById(healerId), 'ENEMY');
        assert.ok(
          !vsHealer.some(r => r.interactionType === 'SHIELD_BREAK_COUNTER'),
          `${breakerId} shield-break no debe disparar counter de escudos contra ${healerId} sin escudos de kit`
        );
      }
    }
    // Pero SÍ contra campeones con escudo de kit real (Shen, Sett, TahmKench)
    for (const shieldChampId of ['Shen', 'Sett', 'TahmKench']) {
      const blitzShield = evaluateAllMechanicalInteractions(champById('Blitzcrank'), champById(shieldChampId), 'ENEMY');
      assert.ok(
        blitzShield.some(r => r.interactionType === 'SHIELD_BREAK_COUNTER'),
        `Blitzcrank debe detectar SHIELD_BREAK_COUNTER frente a campeón con escudo real (${shieldChampId})`
      );
    }
  });

  // B6: Separación AUTOPROTECCIÓN vs PROTECCIÓN A ALIADOS
  check('B6: Separación AUTOPROTECCIÓN vs PROTECCIÓN A ALIADOS', () => {
    const selfOnlyDefenders = ['Sivir', 'Nocturne', 'Vladimir', 'Fizz', 'Gwen', 'MasterYi', 'Pantheon', 'Naafiri', 'Elise', 'Camille', 'Xayah'];
    const hypercarry = champById('Jinx');
    const hyperProf = getAbilityEffectProfile('Jinx', 'Jinx');

    for (const selfId of selfOnlyDefenders) {
      const cap = getChampionCapabilities(selfId);
      assert.equal(cap.defensive.hasAllyRescue ?? false, false, `${selfId} autoprotección no debe marcar hasAllyRescue=true`);
      assert.equal(cap.utility.hasEnchanterSteroid, false, `${selfId} no debe marcar hasEnchanterSteroid=true`);
      const allyInter = evaluateAllMechanicalInteractions(champById(selfId), hypercarry, 'ALLY');
      assert.ok(
        !allyInter.some(i => i.interactionType === 'ENCHANTER_HYPERCARRY_SYNERGY' || i.interactionType === 'DEATH_DELAY_CHAIN_SYNERGY'),
        `${selfId} (autoprotección) no debe generar sinergia de rescate/enchanter hacia ${hyperProf.championName}`
      );
    }

    // Protectores de aliados reales SÍ mantienen hasAllyRescue o muerte retrasada
    for (const allyProtId of ['Kayle', 'Taric', 'Kindred', 'Zilean', 'TahmKench', 'Shen', 'Renata']) {
      const cap = getChampionCapabilities(allyProtId);
      assert.ok(
        cap.defensive.hasAllyRescue || cap.defensive.hasDeathPrevention || cap.defensive.hasInvulnerability,
        `${allyProtId} debe conservar su protección a aliados`
      );
    }
  });

  // B7 & B9 & B8: Propiedades combinatorias sobre drafts aleatorios + corpus completo
  let pairsChecked = 0;
  check('B7: Cero doble conteo de interacciones en evaluador causal, motor mecánico y composición', () => {
    for (let i = 0; i < randomDraftCount; i++) {
      const { blue, red, state } = generateValid5v5Draft(rng);
      const blueIds = blue.map(x => x.championId);
      const redIds = red.map(x => x.championId);

      // 1. scanBoardInteractions deduplicación y cota de importancia
      const scan = scanBoardInteractions(blueIds, redIds, { max: 50 });
      assertFiniteNumber(scan.strategicImportance, `scan[${i}].strategicImportance`);
      assert.ok(scan.strategicImportance >= 0 && scan.strategicImportance <= 1.3 + 1e-9, `scan.strategicImportance fuera de cota: ${scan.strategicImportance}`);

      const seenScanKeys = new Set<string>();
      for (const item of scan.relevant) {
        const k = item.relation === 'ENEMY'
          ? `ENEMY:${item.championA}:${item.kind}`
          : `ALLY:${[item.championA, item.championB].sort().join('~')}:${item.kind}`;
        assert.ok(!seenScanKeys.has(k), `Doble conteo en scanBoardInteractions: ${k}`);
        seenScanKeys.add(k);
        assertFiniteNumber(item.weight, `item.weight(${item.id})`);
      }

      // 2. evaluateCompositionValue trace deduplicado y valores finitos
      const compAB = evaluateCompositionValue({ allyTeam: blue, enemyTeam: red });
      assertFiniteNumber(compAB.compositionValue, `compAB[${i}].compositionValue`);
      const mechEvents = (compAB.trace ?? []).map(t => t.mechanicalEventId);
      assert.equal(new Set(mechEvents).size, mechEvents.length, `Eventos mecánicos duplicados en CompositionLedger (draft ${i})`);
      const acceptedAB = (compAB.trace ?? []).filter(t => t.accepted);
      const shredSet = new Set(acceptedAB.filter(t => t.mechanicalEventId.startsWith('SUSTAINED_SHRED_MELTS_FRONTLINE_')).flatMap(t => t.sourceChampions));
      assert.ok(
        !acceptedAB.some(t => t.mechanicalEventId.startsWith('TRUE_DAMAGE_BYPASSES_TANK_MITIGATION_') && t.sourceChampions.some(c => shredSet.has(c))),
        `alreadyCountedTrueShred: doble conteo SUSTAINED_SHRED + TRUE_DAMAGE_BYPASSES en draft ${i}`
      );

      // 3. Simetría Azul/Rojo (B9)
      const compBA = evaluateCompositionValue({ allyTeam: red, enemyTeam: blue });
      assert.equal(
        compAB.compositionValue + compBA.compositionValue,
        100,
        `Asimetría en evaluateCompositionValue: ${compAB.compositionValue} + ${compBA.compositionValue} !== 100`
      );
      const compMirror = evaluateCompositionValue({ allyTeam: blue, enemyTeam: blue });
      assert.equal(compMirror.compositionValue, 50, `Espejo Blue vs Blue debe ser 50, recibido ${compMirror.compositionValue}`);

      const mBlue = mechanicalAssessment(state, 'BLUE');
      const mRed = mechanicalAssessment(state, 'RED');
      assertFiniteNumber(mBlue.net, `mBlue[${i}].net`);
      assertFiniteNumber(mRed.net, `mRed[${i}].net`);
      assert.ok(Math.abs(mBlue.net + mRed.net) < 1e-6, `Asimetría en mechanicalAssessment: ${mBlue.net} + ${mRed.net} !== 0`);
      assert.ok(Math.abs(mBlue.net) <= 3 + 1e-9, `mechanicalAssessment.net fuera de cota ±3: ${mBlue.net}`);

      // 4. evaluateAllMechanicalInteractions sin interactionType duplicado por par
      for (const a of blueIds) {
        for (const b of redIds) {
          pairsChecked++;
          const rels = evaluateAllMechanicalInteractions(champById(a), champById(b), 'ENEMY');
          const keys = rels.map(r => `${r.interactionType}:${r.advantagedChampId ?? 'SHARED'}`);
          assert.equal(new Set(keys).size, keys.length, `Doble conteo en ${a} vs ${b}: ${keys.join(',')}`);
        }
      }

      // 5. Anti-doble-conteo de carril bot en realizedValue (TOP, JUNGLE, MID, BOT DUO = exactamente 4 carriles)
      const rvBlue = realizedValue(state, 'BLUE');
      assert.equal(rvBlue.lanePairs, 4, `realizedValue no debe contar ADC+SUPPORT por separado (lanePairs=${rvBlue.lanePairs})`);
    }
  });

  // B8: Propagación de incertidumbre en deriver y evaluador
  check('B8: Propagación estricta de incertidumbre (evidencia débil/no verificada nunca alcanza MECANICA_CONFIRMADA ni tier 1-2)', () => {
    // Recorrer muestra amplia determinista de pares sobre el corpus completo
    const sampleChamps = OFFICIAL_173_CHAMPIONS.filter((_, idx) => idx % 3 === 0).map(c => c.id);
    for (const a of sampleChamps) {
      for (const b of sampleChamps) {
        if (a === b) continue;
        for (const rel of ['ALLY', 'ENEMY'] as const) {
          const { relevant } = evaluatePair(a, b, rel);
          for (const inter of relevant) {
            const hasLowConf = inter.sources.some(f => f.confidence === 'BAJA' && f.condition !== 'PENDIENTE_VERIFICACION_DDRAGON');
            const hasNonManualPending = inter.sources.some(f => f.validation === 'NO_VERIFICADO' && f.source !== 'ENRIQUECIMIENTO_MANUAL');
            const hasAnyUnverified = inter.sources.some(f => f.validation === 'NO_VERIFICADO' || f.confidence === 'BAJA');

            if (hasLowConf || hasNonManualPending) {
              assert.ok(inter.tier >= 3, `${inter.id}: evidencia débil/pendiente no puede ser tier ${inter.tier}`);
            }
            if (hasAnyUnverified) {
              assert.equal(inter.layer, 'INFERENCIA_MECANICA', `${inter.id}: no puede marcar MECANICA_CONFIRMADA con fuentes NO_VERIFICADO/BAJA`);
            }
            const mp = mechanicalPoints(inter, true);
            assertFiniteNumber(mp.points, `mechanicalPoints(${inter.id})`);
            if (inter.tier >= 3 || mp.unverified) {
              assert.ok(mp.points <= 0.3 + 1e-9, `${inter.id}: interacción incierta/tier>=3 excede peso máximo 0.3 (${mp.points})`);
            }
          }
        }
      }
    }

    // recommendDecision sobre tableros con incertidumbre/parciales no produce NaN ni colapsa
    for (let i = 0; i < 6; i++) {
      const { state } = generateValid5v5Draft(rng);
      const partialState: DraftState = {
        ...state,
        bluePicks: state.bluePicks.map((p, idx) => idx === 4 ? { ...p, championId: null, isAssigned: false } : p),
        redPicks: state.redPicks.map((p, idx) => idx >= 3 ? { ...p, isAssigned: false } : p),
        turnIndex: 17,
      };
      const rec = recommendDecision(partialState, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO', onlyRoles: ['SUPPORT'] });
      assert.ok(rec.best, 'recommendDecision debe emitir best válido');
      assertFiniteNumber(rec.best!.expectedValue, 'rec.best.expectedValue');
      assertFiniteNumber(rec.best!.searchValue, 'rec.best.searchValue');
    }
  });

  // B9: Separación de interrupción de canalización vs silencio, desplazamiento condicional (Ornn W), y auto-daño semántico (Volibear R vs Locke W)
  check('B9: Interrupción de canalizaciones sin silencio falso, efectos condicionales y auto-daño semántico', () => {
    // 1. Interrupción de canalizaciones sin SILENCE en Kassadin Q / Viktor R / Camille R y todo campeón hasChannelInterrupt && !hasSilence
    const pureChannelInterrupters = OFFICIAL_173_CHAMPIONS.filter(c => {
      const cap = getChampionCapabilities(c.id);
      return Boolean(cap.crowdControl.hasChannelInterrupt && !cap.crowdControl.hasSilence);
    });
    assert.ok(pureChannelInterrupters.length >= 3, 'Debe existir muestra de interruptores de canal sin SILENCE (p.ej. Kassadin, Viktor, Camille)');

    for (const ic of pureChannelInterrupters) {
      const models = getAbilityModels(ic.id);
      const intModel = models.find(m => m.interruptsChannel);
      assert.ok(intModel, `${ic.id} debe marcar interruptsChannel=true en su AbilityModel`);
      assert.ok(!intModel.hardCc.includes('SILENCE'), `${ic.id}:${intModel.key} no debe incluir SILENCE en hardCc`);

      const vsChanneler = evaluatePair(ic.id, 'Malzahar', 'ENEMY').relevant;
      assert.ok(
        vsChanneler.some(i => i.kind === 'INTERRUPCION_DE_CANALIZACION'),
        `${ic.id} debe derivar INTERRUPCION_DE_CANALIZACION frente a Malzahar R`
      );
      const mech = evaluateAllMechanicalInteractions(ic, champById('Katarina'), 'ENEMY');
      assert.ok(
        mech.some(r => r.interactionType === 'CHANNEL_INTERRUPT' && r.advantagedChampId === ic.id),
        `${ic.id} debe generar CHANNEL_INTERRUPT frente a Katarina R`
      );
    }

    // 2. Ornn W: NO emite DISPLACEMENT incondicional ni dispara DESPLAZAMIENTO_A_BORDE con Veigar E
    const ddFacts = JSON.parse(fs.readFileSync('src/data/ddragonAbilityFacts.json', 'utf8')) as {
      champions: Record<string, { abilities: Array<{ slot: string; description: string; tooltip?: string; facts: Array<{ prop: string; value: string; condition?: string }> }> }>;
    };
    const ornnDd = ddFacts.champions['Ornn'];
    assert.ok(ornnDd, 'Falta Ornn en ddragonAbilityFacts');
    const ornnWDd = ornnDd.abilities.find(a => a.slot === 'W')!;
    assert.ok(
      !ornnWDd.facts.some(f => f.prop === 'DISPLACEMENT' && !f.condition),
      'Ornn W no debe emitir DISPLACEMENT incondicional'
    );
    const ornnRaw = JSON.parse(fs.readFileSync('public/data/en_US/champion/Ornn.json', 'utf8')) as {
      data: { Ornn: { spells: Array<{ description: string; tooltip: string }> } };
    };
    const ornnWExtracted = extractFacts(ornnRaw.data.Ornn.spells[1].description, ornnRaw.data.Ornn.spells[1].tooltip);
    assert.ok(
      !ornnWExtracted.some(f => f.prop === 'STATUS' && f.value === 'DISPLACEMENT' && !f.condition),
      'extractFacts sobre Ornn W no debe emitir STATUS=DISPLACEMENT incondicional'
    );
    const ornnWModel = getAbilityModels('Ornn').find(m => m.key === 'W');
    assert.equal(ornnWModel?.displacement, undefined, 'Ornn:W model no debe tener displacement directo');
    const ornnVeigar = evaluatePair('Ornn', 'Veigar', 'ALLY').relevant;
    assert.ok(
      !ornnVeigar.some(i => i.kind === 'DESPLAZAMIENTO_A_BORDE' && i.abilityA.includes('(W)')),
      'Ornn W (Frágil condicional) no debe disparar DESPLAZAMIENTO_A_BORDE con Veigar E'
    );

    // 3. Auto-daño semántico: Volibear R (daño a enemigos debajo) NO emite SELF_DAMAGE; receptor lanzador SÍ
    const voliDd = ddFacts.champions['Volibear'];
    const voliRDd = voliDd.abilities.find(a => a.slot === 'R')!;
    assert.ok(!voliRDd.facts.some(f => f.prop === 'SELF_DAMAGE'), 'Volibear R no debe emitir SELF_DAMAGE');
    assert.ok(voliRDd.facts.some(f => f.prop === 'DAMAGE' && f.value === 'PHYSICAL'), 'Volibear R debe emitir DAMAGE:PHYSICAL');

    const voliRaw = JSON.parse(fs.readFileSync('public/data/en_US/champion/Volibear.json', 'utf8')) as {
      data: { Volibear: { spells: Array<{ description: string; tooltip: string }> } };
    };
    const voliRExtracted = extractFacts(voliRaw.data.Volibear.spells[3].description, voliRaw.data.Volibear.spells[3].tooltip);
    assert.ok(!voliRExtracted.some(f => f.prop === 'SELF_DAMAGE'), 'extractFacts(Volibear R) no debe emitir SELF_DAMAGE');

    const selfCostExtracted = extractFacts(
      'Strikes twice; he suffers damage on the second hit.',
      'Deals <physicalDamage>100 physical damage</physicalDamage> and he suffers <trueDamage>50 true damage</trueDamage>.'
    );
    assert.ok(selfCostExtracted.some(f => f.prop === 'SELF_DAMAGE'), 'Daño autoinfligido ("he suffers") debe emitir SELF_DAMAGE');
  });

  // B10: Coherencia en consumidores reales de producción (compositionDirectional, laneDirectionalShifts, laneValueEngine)
  check('B10: Consumidores reales respetan alcance por habilidad, dirección e interrupción sin doble conteo', () => {
    // 1. compositionDirectional: Poppy/Veigar bloquean dashes de Ornn/Vi/Fiora pero respetan all-unstoppable (Malphite/Sion)
    const teamWithTop = (topId: string) => [
      { championId: topId, role: 'TOP' as Role, roleConfirmed: true },
      { championId: 'Sejuani', role: 'JUNGLE' as Role, roleConfirmed: true },
      { championId: 'Orianna', role: 'MID' as Role, roleConfirmed: true },
      { championId: 'Ashe', role: 'ADC' as Role, roleConfirmed: true },
      { championId: 'Braum', role: 'SUPPORT' as Role, roleConfirmed: true },
    ];
    const poppyEnemyTeam = [
      { championId: 'Poppy', role: 'TOP' as Role, roleConfirmed: true },
      { championId: 'Viego', role: 'JUNGLE' as Role, roleConfirmed: true },
      { championId: 'Veigar', role: 'MID' as Role, roleConfirmed: true },
      { championId: 'Jinx', role: 'ADC' as Role, roleConfirmed: true },
      { championId: 'Janna', role: 'SUPPORT' as Role, roleConfirmed: true },
    ];

    const compOrnn = evaluateCompositionValue({ allyTeam: teamWithTop('Ornn'), enemyTeam: poppyEnemyTeam });
    const traceOrnn = compOrnn.trace ?? [];
    assert.ok(
      traceOrnn.some(e => e.mechanicalEventId.includes('ANTI_DASH_INTERRUPTS_DASH_Ornn')),
      'compositionDirectional debe castigar los dashes reales (E/R) de Ornn frente a Poppy W'
    );
    assert.ok(
      traceOrnn.some(e => e.mechanicalEventId.includes('PERIMETER_CROWD_CONTROL_PUNISHES_DASH_Veigar_ON_Ornn')),
      'compositionDirectional debe castigar los dashes interceptables de Ornn frente a Veigar E'
    );

    const compMalph = evaluateCompositionValue({ allyTeam: teamWithTop('Malphite'), enemyTeam: poppyEnemyTeam });
    const traceMalph = compMalph.trace ?? [];
    assert.ok(
      !traceMalph.some(e => e.mechanicalEventId.includes('ANTI_DASH_INTERRUPTS_DASH_Malphite')),
      'compositionDirectional no debe emitir ANTI_DASH_INTERRUPTS_DASH contra Malphite (R all-unstoppable)'
    );
    assert.ok(
      !traceMalph.some(e => e.mechanicalEventId.includes('PERIMETER_CROWD_CONTROL_PUNISHES_DASH_Veigar_ON_Malphite')),
      'compositionDirectional no debe emitir PERIMETER_CROWD_CONTROL_PUNISHES_DASH contra Malphite'
    );

    // Signo direccional: un dash iniciador (Ornn) sufre shift negativo frente a Poppy W en composición
    const poppyDashEvent = traceOrnn.find(e => e.mechanicalEventId.includes('ANTI_DASH_INTERRUPTS_DASH_Ornn') && e.accepted);
    assert.ok(poppyDashEvent && poppyDashEvent.netShift < 0, 'ANTI_DASH_INTERRUPTS_DASH contra aliado debe aportar netShift negativo');

    // 2. laneDirectionalShifts + laneValueEngine (solo & duo) con interrupción de canalización
    const kassProf = getChampionLaneProfile('Kassadin');
    const kassCap = getChampionCapabilities('Kassadin');
    const katProf = getChampionLaneProfile('Katarina');
    const katCap = getChampionCapabilities('Katarina');
    const allInKassKat = getDirectionalAllInShift(kassProf, kassCap, katProf, katCap, true);
    assert.ok(allInKassKat.shift > 0 && allInKassKat.advantage.includes('definitiva canalizada'), 'getDirectionalAllInShift debe reconocer interrupción de Kassadin Q sobre Katarina R');

    const soloVal = evaluateSoloLaneValue(
      { championId: 'Kassadin', role: 'MID' },
      { championId: 'Katarina', role: 'MID' }
    );
    assertFiniteNumber(soloVal.laneValue, 'evaluateSoloLaneValue(Kassadin vs Katarina)');

    const duoVal = evaluateDuoLaneValue(
      { championId: 'Jinx', role: 'ADC' },
      { championId: 'Camille', role: 'SUPPORT' },
      { championId: 'MissFortune', role: 'ADC' },
      { championId: 'Velkoz', role: 'SUPPORT' }
    );
    assertFiniteNumber(duoVal.laneValue, 'evaluateDuoLaneValue(Camille+Jinx vs MF+Velkoz)');

    // 3. Anti-doble-conteo de carril bot en realizedValue (evita sumar bot duo dos veces como ADC y SUPPORT)
    const fullState: DraftState = {
      bluePicks: [
        { championId: 'Gnar', role: 'TOP', isAssigned: true },
        { championId: 'Sejuani', role: 'JUNGLE', isAssigned: true },
        { championId: 'Syndra', role: 'MID', isAssigned: true },
        { championId: 'Vayne', role: 'ADC', isAssigned: true },
        { championId: 'Lulu', role: 'SUPPORT', isAssigned: true },
      ],
      redPicks: [
        { championId: 'Ornn', role: 'TOP', isAssigned: true },
        { championId: 'Viego', role: 'JUNGLE', isAssigned: true },
        { championId: 'Orianna', role: 'MID', isAssigned: true },
        { championId: 'Ashe', role: 'ADC', isAssigned: true },
        { championId: 'Braum', role: 'SUPPORT', isAssigned: true },
      ],
      blueBans: [],
      redBans: [],
      turnIndex: 20,
      playerSide: 'BLUE',
    };
    const rv = realizedValue(fullState, 'BLUE');
    assert.equal(rv.lanePairs, 4, `Anti-doble-conteo bot: realizedValue debe agregar 4 carriles (TOP/JG/MID/BOT), recibido ${rv.lanePairs}`);
    assertFiniteNumber(rv.overall, 'realizedValue.overall');

    // 4. Anti-doble-conteo alreadyCountedTrueShred en compositionDirectional (Lillia frente a Thresh no debe sumar SUSTAINED_SHRED + TRUE_DAMAGE_BYPASSES)
    const trueShredBlue = [
      { championId: 'Malphite', role: 'TOP' as Role, roleConfirmed: true },
      { championId: 'Lillia', role: 'JUNGLE' as Role, roleConfirmed: true },
      { championId: 'Lux', role: 'MID' as Role, roleConfirmed: true },
      { championId: 'Ziggs', role: 'ADC' as Role, roleConfirmed: true },
      { championId: 'Karma', role: 'SUPPORT' as Role, roleConfirmed: true },
    ];
    const trueShredRed = [
      { championId: 'Garen', role: 'TOP' as Role, roleConfirmed: true },
      { championId: 'LeeSin', role: 'JUNGLE' as Role, roleConfirmed: true },
      { championId: 'Ahri', role: 'MID' as Role, roleConfirmed: true },
      { championId: 'Ashe', role: 'ADC' as Role, roleConfirmed: true },
      { championId: 'Thresh', role: 'SUPPORT' as Role, roleConfirmed: true },
    ];
    const compShredAB = evaluateCompositionValue({ allyTeam: trueShredBlue, enemyTeam: trueShredRed });
    const compShredBA = evaluateCompositionValue({ allyTeam: trueShredRed, enemyTeam: trueShredBlue });
    const lilliaShred = (compShredAB.trace ?? []).some(t => t.accepted && t.mechanicalEventId.startsWith('SUSTAINED_SHRED_MELTS_FRONTLINE_Thresh_VS_Lillia'));
    const lilliaTrueBypass = (compShredAB.trace ?? []).some(t => t.accepted && t.mechanicalEventId.startsWith('TRUE_DAMAGE_BYPASSES_TANK_MITIGATION_Lillia_'));
    assert.ok(lilliaShred, 'Lillia debe acreditarse en SUSTAINED_SHRED_MELTS_FRONTLINE frente a Thresh');
    assert.equal(lilliaTrueBypass, false, 'alreadyCountedTrueShred: Lillia no debe duplicar TRUE_DAMAGE_BYPASSES_TANK_MITIGATION tras SUSTAINED_SHRED');
    assert.equal(compShredAB.compositionValue + compShredBA.compositionValue, 100, 'Simetría espejo preservada tras corregir alreadyCountedTrueShred');

    // En cambio, KSante (inflatedResistancesTank=true) no entra en SUSTAINED_SHRED y conserva TRUE_DAMAGE_BYPASSES_TANK_MITIGATION
    const compKSante = evaluateCompositionValue({ allyTeam: teamWithTop('KSante'), enemyTeam: poppyEnemyTeam });
    assert.ok(
      (compKSante.trace ?? []).some(t => t.accepted && t.mechanicalEventId.startsWith('TRUE_DAMAGE_BYPASSES_TANK_MITIGATION_KSante_')),
      'KSante excluido de SUSTAINED_SHRED debe conservar TRUE_DAMAGE_BYPASSES_TANK_MITIGATION'
    );

    // 5. Interrupción de canalización por habilidad: Sion R imparable NO debe impedir interrumpir Sion Q (Decimating Smash)
    const kassVsSion = evaluateAllMechanicalInteractions(champById('Kassadin'), champById('Sion'), 'ENEMY');
    assert.ok(
      kassVsSion.some(r => r.interactionType === 'CHANNEL_INTERRUPT' && r.description.includes('Decimating Smash')),
      'Kassadin Q debe interrumpir Sion Q (Decimating Smash) sin confundir Sion R imparable con inmunidad total de kit'
    );

    // 6. compositionWinConditions (ANTI_DIVE_PEEL, DISENGAGE_COUNTER_ENGAGE, ZONE_CONTROL):
    // inmunidad a CC y guardias puntuales evaluados por habilidad, nunca promovidos a inmunidad global del campeón
    const peelAndZoneAllies = [
      { championId: 'Poppy', role: 'TOP' as Role, roleConfirmed: true },
      { championId: 'Maokai', role: 'JUNGLE' as Role, roleConfirmed: true },
      { championId: 'Anivia', role: 'MID' as Role, roleConfirmed: true },
      { championId: 'Jinx', role: 'ADC' as Role, roleConfirmed: true },
      { championId: 'Janna', role: 'SUPPORT' as Role, roleConfirmed: true },
    ];
    const wcOf = (enemyId: string) => {
      const plans = identifyTeamWinConditions(peelAndZoneAllies, [{ championId: enemyId, role: 'TOP' as Role, roleConfirmed: true }]);
      const find = (k: string) => plans.find(p => p.winCondition === k)!;
      return {
        antiDive: find('ANTI_DIVE_PEEL'),
        disengage: find('DISENGAGE_COUNTER_ENGAGE'),
        zone: find('ZONE_CONTROL'),
      };
    };

    const baselineZoneScore = wcOf('Garen').zone.score;

    // Kits mixtos y protecciones puntuales: sus dashes/habilidades restantes siguen siendo interrumpibles;
    // NO deben promoverse a inmunidad global ni reducir ZONE_CONTROL como bypassers CC-inmunes
    const mixedAndPunctualNoBypass = ['Ornn', 'Fiora', 'KSante', 'Warwick', 'Vi', 'Briar', 'DrMundo', 'Udyr', 'Gangplank', 'Alistar'];
    for (const id of mixedAndPunctualNoBypass) {
      const res = wcOf(id);
      assert.equal(
        res.antiDive.counterEvidence.some(e => e.includes(id)),
        false,
        `ANTI_DIVE_PEEL no debe tratar a ${id} como inmune global a CC/peel por una habilidad puntual`
      );
      assert.equal(
        res.disengage.counterEvidence.some(e => e.includes(id)),
        false,
        `DISENGAGE_COUNTER_ENGAGE no debe tratar a ${id} como inmune global al desenganche`
      );
      assert.equal(
        res.zone.counterEvidence.some(e => e.includes(id)),
        false,
        `ZONE_CONTROL no debe listar a ${id} como bypasser CC-inmune`
      );
      assert.equal(
        res.zone.score,
        baselineZoneScore,
        `ZONE_CONTROL score no debe penalizarse (-10) por protección puntual de ${id}`
      );
    }

    // Ambessa: R imparable + P dashes interrumpibles (sin inmunidad global a peel/disengage), pero hasBlinks=true sí cuenta como parpadeo en ZONE_CONTROL
    const ambessaRes = wcOf('Ambessa');
    assert.equal(ambessaRes.antiDive.counterEvidence.some(e => e.includes('Ambessa')), false, 'Ambessa P es interrumpible; no tiene inmunidad global en ANTI_DIVE_PEEL');
    assert.equal(ambessaRes.disengage.counterEvidence.some(e => e.includes('Ambessa')), false, 'Ambessa no tiene inmunidad sostenida en DISENGAGE_COUNTER_ENGAGE');
    assert.ok(ambessaRes.zone.counterEvidence.some(e => e.includes('Ambessa') && e.includes('parpadeo')), 'Ambessa en ZONE_CONTROL solo debe citar parpadeo (nunca inmunidad a CC)');

    // Escudos de hechizo (Morgana E, Malzahar P, Sivir E, Nocturne W): citan escudo concreto en ANTI_DIVE_PEEL,
    // pero NO inmunidad sostenida en DISENGAGE_COUNTER_ENGAGE ni bypass de barreras en ZONE_CONTROL
    for (const ssId of ['Morgana', 'Malzahar', 'Sivir', 'Nocturne']) {
      const res = wcOf(ssId);
      assert.ok(
        res.antiDive.counterEvidence.some(e => e.includes(ssId) && e.includes('escudo de hechizos')),
        `ANTI_DIVE_PEEL debe reportar escudo de hechizos por habilidad para ${ssId}`
      );
      assert.equal(
        res.disengage.counterEvidence.some(e => e.includes(ssId)),
        false,
        `DISENGAGE_COUNTER_ENGAGE no debe promover el escudo de hechizos de ${ssId} a inmunidad a CC`
      );
      assert.equal(
        res.zone.score,
        baselineZoneScore,
        `ZONE_CONTROL no debe considerar a ${ssId} un bypasser CC-inmune de barreras`
      );
    }

    // All-dashes unstoppable (Malphite R, Sion R, Shyvana R, RekSai R): cita explícitamente la habilidad (R) en ANTI_DIVE_PEEL/DISENGAGE,
    // sin promoverla a inmunidad sostenida en ZONE_CONTROL
    for (const allUnstopId of ['Malphite', 'Sion', 'Shyvana', 'RekSai']) {
      const res = wcOf(allUnstopId);
      assert.ok(
        res.antiDive.counterEvidence.some(e => e.includes(`${allUnstopId} (R)`) && e.includes('desplazamiento imparable')),
        `ANTI_DIVE_PEEL debe distinguir desplazamiento imparable por habilidad (${allUnstopId} (R))`
      );
      assert.ok(
        res.disengage.counterEvidence.some(e => e.includes(`${allUnstopId} (R)`) && e.includes('solo durante su desplazamiento imparable')),
        `DISENGAGE_COUNTER_ENGAGE debe acotar la imparabilidad de ${allUnstopId} a (R)`
      );
      assert.equal(
        res.zone.score,
        baselineZoneScore,
        `ZONE_CONTROL no debe promover ${allUnstopId} (R) a inmunidad sostenida`
      );
    }

    // Inmunidad sostenida real (Olaf R): SÍ aplica en las 3 condiciones y penaliza ZONE_CONTROL (-10)
    const olafRes = wcOf('Olaf');
    assert.ok(olafRes.antiDive.counterEvidence.some(e => e.includes('Olaf (R)') && e.includes('inmunidad sostenida')));
    assert.ok(olafRes.disengage.counterEvidence.some(e => e.includes('Olaf (R)') && e.includes('inmunidad sostenida')));
    assert.ok(olafRes.zone.counterEvidence.some(e => e.includes('Olaf (R)') && e.includes('inmunidad sostenida')));
    assert.equal(olafRes.zone.score, baselineZoneScore - 10, 'Olaf R (TOTAL_IMMUNITY) debe descontar 10 puntos en ZONE_CONTROL');

    // Blink real (Ezreal, Kassadin): sigue penalizando ZONE_CONTROL (-10) sin confundirlo con inmunidad a CC
    for (const blinkId of ['Ezreal', 'Kassadin']) {
      const res = wcOf(blinkId);
      assert.equal(res.zone.score, baselineZoneScore - 10, `${blinkId} (BLINK) debe descontar 10 puntos en ZONE_CONTROL`);
      assert.ok(res.zone.counterEvidence.some(e => e.includes(blinkId) && e.includes('parpadeo') && !e.includes('inmunidad')));
    }

    // Invariante universal sobre los 173 campeones: ningún campeón sin blink ni inmunidad sostenida
    // puede descontar score en ZONE_CONTROL ni figurar con inmunidad sostenida en DISENGAGE_COUNTER_ENGAGE
    for (const c of OFFICIAL_173_CHAMPIONS) {
      const cap = getChampionCapabilities(c.id);
      const mobGuard = getAbilityMobilityGuardProfile(c.id);
      const res = wcOf(c.id);
      if (!cap.mobility.hasBlinks && !mobGuard.hasSustainedCCImmunity) {
        assert.equal(
          res.zone.score,
          baselineZoneScore,
          `${c.id}: sin blink ni inmunidad sostenida no debe penalizar ZONE_CONTROL`
        );
      }
      if (!mobGuard.hasSustainedCCImmunity && !mobGuard.hasAllDashesUnstoppable) {
        assert.equal(
          res.disengage.counterEvidence.length,
          0,
          `${c.id}: sin inmunidad sostenida ni all-dashes unstoppable no debe aparecer en DISENGAGE_COUNTER_ENGAGE.counterEvidence`
        );
      }
    }
  });

  return {
    passedCount: checks.length,
    checks,
    randomDraftsChecked: randomDraftCount,
    pairsChecked,
  };
}
