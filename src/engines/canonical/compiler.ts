/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Unified CanonicalChampionIR Compiler (Stage 2).
 * Compiles Data Dragon facts, ability models, ability effect profiles,
 * capability registries, lane profiles, role profiles, and curated annotations
 * into a single canonical representation without silent overwrites.
 */

import { OFFICIAL_173_CHAMPIONS } from '../../utils/officialChampionsData';
import { ALL_173_ABILITY_PROFILES } from '../../utils/abilityProfilesData';
import {
  CAPABILITY_REGISTRY,
  CANONICAL_ATTACK_RANGES,
  DEFAULT_CAPABILITIES,
  type AbilityDamageDetail,
  type ChampionCapabilities,
  type DamageCategory,
} from '../../utils/championCapabilities';
import {
  LANE_PROFILES_REGISTRY,
  type ChampionLaneProfile,
  type LaneRating,
} from '../../utils/championLaneProfiles';
import { CHAMPION_ROLE_PROFILES } from '../../utils/championRoles';
import { getAbilityModels, getAbilityMobilityGuardProfile, DATA_DRAGON_VERSION } from '../interactions/abilityModels';
import type { AbilityKey, AbilityModel, DisplacementSpec, ModelFact, ZoneSpec } from '../interactions/types';
import type { Champion, Role } from '../../types';
import DD_FACTS from '../../data/ddragonAbilityFacts.json';
import DD_DISCREPANCIES from '../../data/ddragonDiscrepancies.json';
import type {
  AbilityDeliveryKind,
  CanonicalAbilityIR,
  CanonicalCacheStats,
  CanonicalChampionIR,
  CCProtectionKind,
  ConditionalAbilityEffect,
  DamageCadence,
  EvidenceSource,
  FieldConfidence,
  FieldConflict,
  MobilityKind,
  SourcedField,
  TargetScope,
  VerificationStatus,
} from './types';

const COMPILER_VERSION = '2.0.0-m1';
const ABILITY_KEYS: AbilityKey[] = ['P', 'Q', 'W', 'E', 'R'];

interface RawDdFact {
  prop: string;
  value: string;
  method: string;
  confidence: 'ALTA' | 'MEDIA' | 'BAJA';
  evidence: string;
  condition?: string;
}

interface RawDdAbility {
  slot: string;
  spellId?: string;
  name: string;
  ref: string;
  description: string;
  selfCast?: boolean;
  maxrank?: number;
  cooldown?: number[];
  range?: number[];
  rangeBurn?: string;
  facts: RawDdFact[];
}

interface RawDdChampion {
  key: string;
  name: string;
  title?: string;
  tags?: string[];
  partype?: string;
  ref?: string;
  abilities: RawDdAbility[];
}

interface RawDiscrepancyItem {
  champion: string;
  slot: string;
  state: string;
  direction: string;
  class: string;
  evidence: string;
}

const DD_DATA = DD_FACTS as unknown as { version: string; champions: Record<string, RawDdChampion> };
const DD_BY_NORM = new Map<string, RawDdChampion>(
  Object.entries(DD_DATA.champions || {}).map(([id, c]) => [normKey(id), c])
);

const DISCREPANCY_ITEMS = ((DD_DISCREPANCIES as { items?: RawDiscrepancyItem[] }).items || []);
const DISCREPANCIES_BY_CHAMP_SLOT = new Map<string, RawDiscrepancyItem[]>();
for (const item of DISCREPANCY_ITEMS) {
  const k = `${normKey(item.champion)}:${item.slot}`;
  const list = DISCREPANCIES_BY_CHAMP_SLOT.get(k) ?? [];
  list.push(item);
  DISCREPANCIES_BY_CHAMP_SLOT.set(k, list);
}

const PROF_BY_NORM = new Map(
  Object.entries(ALL_173_ABILITY_PROFILES).map(([id, prof]) => [normKey(id), prof])
);

const ROSTER_BY_NORM = new Map<string, Champion>(
  OFFICIAL_173_CHAMPIONS.map(c => [normKey(c.id), c])
);

export function normKey(s: string): string {
  return (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

const SPEED_SURGE_RE = /\b(gains?|grants?|bonus)\b[^.]*\bmove(?:ment)?\s*speed\b/i;
const TERRAIN_LEAP_RE = /\b(vault|leap|hop|jump|phase|dash(?:es)?\s+over|pass(?:es)?\s+through)\b[^.]*\b(wall|terrain|obstacle|turret)s?\b/i;
const HEAL_TEXT_RE = /\b(heals?|restor(?:e|es|ing)\s+health|regain(?:s|ing)?\s+health)\b/i;
const ALLY_TARGET_RE = /\b(ally|allies|allied\s+champions?|friendly\s+champions?|target\s+ally|nearby\s+allies)\b/i;
const SHIELD_TEXT_RE = /\b(shield(?:s|ed|ing)?|gains?\s+a\s+shield|barrier\s+that\s+absorbs?|absorbs?\s+(?:up\s+to\s+|#?\s*)?(?:magic\s+)?damage)\b/i;
const PERCENT_MAX_HP_RE = /\b(?:max(?:imum)?|missing|current)\s+health\b[^.]*\bdamage\b|\b%\s*(?:of\s+(?:their|the\s+target'?s)\s+)?(?:max(?:imum)?\s+)?health\b/i;

const canonicalCache = new Map<string, CanonicalChampionIR>();
let cacheStats: CanonicalCacheStats = {
  size: 0,
  hits: 0,
  misses: 0,
  compilations: 0,
  lastFullCompileMs: null,
};

function mapFactConfidence(c?: 'ALTA' | 'MEDIA' | 'BAJA'): FieldConfidence {
  if (c === 'ALTA') return 'HIGH';
  if (c === 'MEDIA') return 'MEDIUM';
  if (c === 'BAJA') return 'LOW';
  return 'NONE';
}

function modelFactsToSources(facts: ModelFact[]): EvidenceSource[] {
  return facts.map(f => ({
    sourceId:
      f.source === 'DATA_DRAGON'
        ? 'DATA_DRAGON'
        : f.source === 'ENRIQUECIMIENTO_MANUAL'
        ? 'CURATED_MODELS'
        : 'ABILITY_PROFILES',
    version: f.version,
    ref: f.ref,
    method: f.method,
    prop: f.prop,
    factConfidence: f.confidence,
    factValidation: f.validation,
    rawValue: f.value,
    ...(f.condition ? { condition: f.condition } : {}),
  }));
}

function unknownField<T>(note: string, sources: EvidenceSource[] = []): SourcedField<T> {
  return {
    value: 'UNKNOWN',
    status: 'UNKNOWN',
    confidence: 'NONE',
    sources,
    notes: [note],
  };
}

function makeField<T>(
  value: T,
  status: VerificationStatus,
  confidence: FieldConfidence,
  sources: EvidenceSource[],
  conflicts?: FieldConflict[],
  notes?: string[]
): SourcedField<T> {
  return {
    value,
    status,
    confidence,
    sources,
    ...(conflicts && conflicts.length > 0 ? { conflicts } : {}),
    ...(notes && notes.length > 0 ? { notes } : {}),
  };
}

function compileBoolFromCapAndEvidence(
  fieldPath: string,
  hasCap: boolean,
  capValue: boolean,
  capRef: string,
  secondaryValue: boolean | null,
  secondarySource: EvidenceSource | null,
  resolutionRule: string,
  allConflicts: FieldConflict[]
): SourcedField<boolean> {
  if (!hasCap && (secondaryValue === null || !secondarySource)) {
    return unknownField<boolean>(`Sin evidencia en CAPABILITY_REGISTRY ni fuente secundaria para ${fieldPath}`);
  }
  if (!hasCap && secondaryValue !== null && secondarySource) {
    return makeField(secondaryValue, 'PARTIALLY_VERIFIED', 'MEDIUM', [secondarySource]);
  }
  const capSrc: EvidenceSource = {
    sourceId: 'CAPABILITY_REGISTRY',
    version: '16.19.1',
    ref: capRef,
    method: 'REGISTRY_CAPABILITY',
    rawValue: capValue,
  };
  if (secondaryValue === null || !secondarySource) {
    return makeField(capValue, 'PARTIALLY_VERIFIED', 'MEDIUM', [capSrc]);
  }
  if (capValue === secondaryValue) {
    return makeField(capValue, 'VERIFIED', 'HIGH', [capSrc, secondarySource]);
  }
  const conflict: FieldConflict = {
    fieldPath,
    sources: [
      { sourceId: capSrc.sourceId, ref: capSrc.ref, value: capValue },
      { sourceId: secondarySource.sourceId, ref: secondarySource.ref, value: secondaryValue },
    ],
    resolutionRule,
  };
  allConflicts.push(conflict);
  return makeField(
    secondaryValue,
    'CONFLICTING',
    'MEDIUM',
    [capSrc, secondarySource],
    [conflict],
    [resolutionRule]
  );
}

function compileAbilitySlot(
  normId: string,
  key: AbilityKey,
  ddAbility: RawDdAbility | undefined,
  model: AbilityModel | undefined,
  prof: (typeof ALL_173_ABILITY_PROFILES)[string] | undefined,
  allConflicts: FieldConflict[],
  requiresAllyTarget = false
): CanonicalAbilityIR {
  const ddRef = ddAbility?.ref ?? null;
  const ddFacts = ddAbility?.facts ?? [];
  const desc = ddAbility?.description ?? '';
  const slotDiscrepancies = DISCREPANCIES_BY_CHAMP_SLOT.get(`${normId}:${key}`) ?? [];

  const ddSource = (
    method: string,
    rawValue?: unknown,
    condition?: string,
    prop?: string,
    factConfidence?: 'ALTA' | 'MEDIA' | 'BAJA',
    factValidation?: 'CONFIRMADO_POR_DOS_FUENTES' | 'UNA_FUENTE' | 'NO_VERIFICADO'
  ): EvidenceSource => ({
    sourceId: 'DATA_DRAGON',
    version: DATA_DRAGON_VERSION,
    ref: ddRef ?? `ddragonAbilityFacts#${normId}.${key}`,
    method,
    ...(prop ? { prop } : {}),
    ...(factConfidence ? { factConfidence } : {}),
    ...(factValidation ? { factValidation } : {}),
    rawValue,
    ...(condition ? { condition } : {}),
  });

  const modelSources = model ? modelFactsToSources(model.facts) : [];
  const slotRefFallback: EvidenceSource[] = ddAbility ? [ddSource('OFFICIAL_SPELL_RECORD', ddAbility.name)] : [];
  const modelFactsMatching = (props: string[]): EvidenceSource[] => {
    if (!model) return slotRefFallback;
    const matched = modelFactsToSources(model.facts.filter(f => props.includes(f.prop)));
    return matched.length > 0 ? matched : slotRefFallback;
  };
  const baseSources: EvidenceSource[] = slotRefFallback.length > 0 ? slotRefFallback : modelSources.slice(0, 1);

  // Name
  const nameVal = ddAbility?.name ?? model?.name;
  const name: SourcedField<string> = nameVal
    ? makeField(
        nameVal,
        ddAbility && model ? 'VERIFIED' : 'PARTIALLY_VERIFIED',
        ddAbility ? 'HIGH' : 'MEDIUM',
        ddAbility ? [ddSource('OFFICIAL_SPELL_NAME', nameVal)] : modelSources.slice(0, 1)
      )
    : unknownField(`Sin registro de nombre para ${normId}:${key}`);

  // Range & Cooldown
  const rangeBurn: SourcedField<number[] | string | null> = ddAbility
    ? makeField(
        ddAbility.range ?? ddAbility.rangeBurn ?? null,
        'VERIFIED',
        'HIGH',
        [ddSource('OFFICIAL_RANGE_BURN', ddAbility.rangeBurn ?? ddAbility.range ?? null)]
      )
    : unknownField(`Sin datos de rango para ${normId}:${key}`);

  const cooldownBurn: SourcedField<number[] | null> = ddAbility
    ? makeField(
        ddAbility.cooldown ?? null,
        'VERIFIED',
        'HIGH',
        [ddSource('OFFICIAL_COOLDOWN', ddAbility.cooldown ?? null)]
      )
    : unknownField(`Sin datos de enfriamiento para ${normId}:${key}`);

  // Delivery kinds
  const rawDeliveries = new Set<AbilityDeliveryKind>();
  if (model?.delivery) rawDeliveries.add(model.delivery);
  for (const dk of model?.deliveryKinds ?? []) {
    rawDeliveries.add(dk as AbilityDeliveryKind);
  }
  for (const df of ddFacts) {
    if (df.prop.startsWith('DELIVERY_')) {
      rawDeliveries.add(df.prop.slice(9) as AbilityDeliveryKind);
    }
  }
  const deliveryList = [...rawDeliveries];
  const deliverySources = modelFactsMatching(['DELIVERY', ...ddFacts.filter(f => f.prop.startsWith('DELIVERY_')).map(f => f.prop)]);
  const deliveryKinds: SourcedField<AbilityDeliveryKind[]> =
    deliveryList.length > 0
      ? makeField(
          deliveryList,
          model?.delivery && ddFacts.some(f => f.prop.startsWith('DELIVERY_')) ? 'VERIFIED' : 'PARTIALLY_VERIFIED',
          model?.delivery ? 'MEDIUM' : 'LOW',
          deliverySources
        )
      : unknownField(`Sin tipo de entrega confirmado para ${normId}:${key}`, slotRefFallback);

  // CC Protection (ability-specific, strictly separated)
  let ccProtKind: CCProtectionKind = 'NONE';
  const ccProtSources: EvidenceSource[] = [];
  const ccProtNotes: string[] = [];

  if (prof?.ccImmunity?.abilityKey === key) {
    ccProtSources.push({
      sourceId: 'ABILITY_PROFILES',
      version: 'local',
      ref: `abilityProfilesData#${normId}.ccImmunity(${key})`,
      method: 'PERFIL_EXISTENTE',
      rawValue: prof.ccImmunity.type,
    });
    switch (prof.ccImmunity.type) {
      case 'TOTAL_IMMUNITY':
        ccProtKind = 'TOTAL_IMMUNITY';
        break;
      case 'SPELL_PARRY':
        ccProtKind = 'SPELL_PARRY';
        break;
      case 'PASSIVE_ABSORPTION':
        ccProtKind = 'PASSIVE_ABSORPTION';
        break;
      case 'UNSTOPPABLE_DURING_CAST':
        ccProtKind = 'UNSTOPPABLE_DURING_CAST';
        break;
      case 'CLEANSE':
        ccProtKind = 'CLEANSE';
        break;
    }
  }
  if (prof?.spellShield?.abilityKey === key || model?.ccGuard?.mode === 'SPELL_SHIELD' || ddFacts.some(f => f.prop === 'SPELL_SHIELD')) {
    if (ccProtKind === 'PASSIVE_ABSORPTION') {
      ccProtNotes.push('También posee propiedad SPELL_SHIELD pasiva');
    } else if (ccProtKind === 'NONE') {
      ccProtKind = 'SPELL_SHIELD';
    }
    if (prof?.spellShield?.abilityKey === key) {
      ccProtSources.push({
        sourceId: 'ABILITY_PROFILES',
        version: 'local',
        ref: `abilityProfilesData#${normId}.spellShield(${key})`,
        method: 'PERFIL_EXISTENTE',
        rawValue: prof.spellShield.shieldType,
      });
    }
  }
  if (ccProtKind === 'NONE' && model?.ccGuard) {
    const modeMap: Record<string, CCProtectionKind> = {
      PARRY: 'SPELL_PARRY',
      UNSTOPPABLE: 'UNSTOPPABLE_DURING_CAST',
      IMMUNE: 'TOTAL_IMMUNITY',
      SPELL_SHIELD: 'SPELL_SHIELD',
      CLEANSE: 'CLEANSE',
    };
    ccProtKind = modeMap[model.ccGuard.mode] ?? 'NONE';
  }
  if (prof?.invulnerability?.abilityKey === key || model?.invulnerable || model?.untargetable) {
    const invType = prof?.invulnerability?.type;
    const invKind: CCProtectionKind =
      invType === 'DEATH_PREVENTION'
        ? 'DEATH_PREVENTION'
        : invType === 'UNTARGETABLE' || model?.untargetable
        ? 'UNTARGETABILITY'
        : 'INVULNERABILITY';
    if (ccProtKind === 'NONE') {
      ccProtKind = invKind;
    } else {
      ccProtNotes.push(`También otorga ${invKind} durante esta habilidad`);
    }
    if (prof?.invulnerability?.abilityKey === key) {
      ccProtSources.push({
        sourceId: 'ABILITY_PROFILES',
        version: 'local',
        ref: `abilityProfilesData#${normId}.invulnerability(${key})`,
        method: 'PERFIL_EXISTENTE',
        rawValue: prof.invulnerability.type,
      });
    }
  } else if (ccProtKind === 'NONE' && /\bstasis\b/i.test(desc)) {
    ccProtKind = 'INVULNERABILITY';
    ccProtNotes.push('Estasis: también otorga UNTARGETABILITY durante esta habilidad');
    ccProtSources.push(ddSource('STASIS_PATTERN', true));
  }
  for (const f of model?.facts ?? []) {
    if (['UNSTOPPABLE', 'SPELL_SHIELD', 'CLEANSES', 'INVULNERABLE', 'UNTARGETABLE', 'CCGUARD'].includes(f.prop)) {
      ccProtSources.push(...modelFactsToSources([f]));
    }
  }

  const ccConfirmedByTwoSources = (model?.facts ?? []).some(
    f =>
      ['UNSTOPPABLE', 'SPELL_SHIELD', 'CLEANSES', 'INVULNERABLE', 'UNTARGETABLE'].includes(f.prop) &&
      f.validation === 'CONFIRMADO_POR_DOS_FUENTES'
  );
  const ccProtectionStatus: VerificationStatus =
    ccProtKind === 'NONE'
      ? ddAbility
        ? 'VERIFIED'
        : 'UNKNOWN'
      : ccConfirmedByTwoSources || ccProtSources.length >= 2
      ? 'VERIFIED'
      : 'PARTIALLY_VERIFIED';

  const allyDescMatch = ALLY_TARGET_RE.test(desc);
  const isAllyProtectedByRescue = Boolean(
    allyDescMatch &&
      (ccProtKind === 'SPELL_SHIELD' ||
        ccProtKind === 'CLEANSE' ||
        ccProtKind === 'INVULNERABILITY' ||
        ccProtKind === 'DEATH_PREVENTION' ||
        Boolean(model?.delaysDeath) ||
        (prof?.globalIntervention?.abilityKey === key && prof.globalIntervention.kind === 'GLOBAL_ALLY_SHIELD'))
  );

  const ccProtection = {
    kind:
      ccProtectionStatus === 'UNKNOWN'
        ? unknownField<CCProtectionKind>(`Sin datos para evaluar protección CC en ${normId}:${key}`)
        : makeField(
            ccProtKind,
            ccProtectionStatus,
            ccProtectionStatus === 'VERIFIED' ? 'HIGH' : 'MEDIUM',
            ccProtSources.length > 0 ? ccProtSources : baseSources,
            undefined,
            ccProtNotes
          ),
    protectsAllies: ddAbility || model
      ? makeField(
          isAllyProtectedByRescue,
          ddAbility ? 'PARTIALLY_VERIFIED' : 'UNKNOWN',
          ddAbility ? 'MEDIUM' : 'NONE',
          ddAbility ? [ddSource('ALLY_TARGET_PATTERN', isAllyProtectedByRescue)] : baseSources
        )
      : unknownField<boolean>(`Sin datos de objetivo aliado para ${normId}:${key}`),
    windowSeconds:
      ccProtectionStatus === 'UNKNOWN'
        ? unknownField<number | null>(`Sin datos de ventana de protección para ${normId}:${key}`)
        : model?.ccGuard?.windowSeconds !== undefined
        ? makeField(
            model.ccGuard.windowSeconds,
            'PARTIALLY_VERIFIED',
            'MEDIUM',
            modelFactsToSources(model.facts.filter(f => f.prop === 'CCGUARD'))
          )
        : prof?.invulnerability?.abilityKey === key && prof.invulnerability.durationSeconds > 0
        ? makeField(
            prof.invulnerability.durationSeconds,
            'PARTIALLY_VERIFIED',
            'MEDIUM',
            [
              {
                sourceId: 'ABILITY_PROFILES',
                version: 'local',
                ref: `abilityProfilesData#${normId}.invulnerability(${key})`,
                method: 'PERFIL_EXISTENTE',
                rawValue: prof.invulnerability.durationSeconds,
              },
            ]
          )
        : makeField<number | null>(null, ccProtKind === 'NONE' ? 'VERIFIED' : 'PARTIALLY_VERIFIED', 'LOW', ccProtSources),
    returnsStunToSource:
      ccProtectionStatus === 'UNKNOWN'
        ? unknownField<boolean>(`Sin datos de retorno de aturdimiento para ${normId}:${key}`)
        : makeField(
            Boolean(model?.ccGuard?.returnsStunToSource),
            model?.ccGuard ? 'PARTIALLY_VERIFIED' : 'VERIFIED',
            model?.ccGuard?.returnsStunToSource ? 'MEDIUM' : 'HIGH',
            ccProtSources
          ),
  };

  // Mobility distinction: DASH | BLINK | SPEED_SURGE | UNSTOPPABLE_CHARGE | TERRAIN_LEAP
  const mobilityKinds = new Set<MobilityKind>();
  const mobSources: EvidenceSource[] = [];
  const hasBlinkFact = ddFacts.some(f => f.prop === 'BLINKS_SELF');
  const hasDashFact = Boolean(model?.selfDash) || ddFacts.some(f => f.prop === 'DASHES_SELF');
  const isUnstoppableAbility = ccProtKind === 'UNSTOPPABLE_DURING_CAST' || ccProtKind === 'TOTAL_IMMUNITY';
  const hasTerrainLeapText = TERRAIN_LEAP_RE.test(desc);
  const hasSpeedSurgeText = SPEED_SURGE_RE.test(desc);

  if (hasBlinkFact) {
    mobilityKinds.add('BLINK');
  }
  if (hasTerrainLeapText) {
    mobilityKinds.add('TERRAIN_LEAP');
    mobSources.push(ddSource('TERRAIN_LEAP_PATTERN', true));
  }
  if (hasDashFact && isUnstoppableAbility) {
    mobilityKinds.add('UNSTOPPABLE_CHARGE');
    mobSources.push(...ccProtSources);
  } else if (isUnstoppableAbility && /\b(beelines?|charge|charges|launch(?:es)?)\b/i.test(desc)) {
    // Handles unstoppable travel ultimates like Briar R without conflating stationary casts (Ornn W)
    mobilityKinds.add('UNSTOPPABLE_CHARGE');
    mobSources.push(ddSource('UNSTOPPABLE_TRAVEL_PATTERN', true));
  } else if (hasDashFact && !(hasBlinkFact && ccProtKind === 'UNTARGETABILITY')) {
    // Preserve DASH alongside BLINK on hybrid abilities (e.g. Ekko E, LeBlanc W, Aurora R),
    // but never treat untargetable blink-assassins like Zed R as a stoppable ground dash.
    mobilityKinds.add('DASH');
  }
  if (hasSpeedSurgeText) {
    mobilityKinds.add('SPEED_SURGE');
    mobSources.push(ddSource('SPEED_SURGE_PATTERN', true));
  }
  if (model) {
    mobSources.push(...modelFactsToSources(model.facts.filter(f => f.prop === 'DASHES_SELF' || f.prop === 'BLINKS_SELF' || f.prop === 'SELFDASH')));
  } else {
    for (const f of ddFacts.filter(f => f.prop === 'DASHES_SELF' || f.prop === 'BLINKS_SELF')) {
      mobSources.push(ddSource(f.method, f.value, f.condition, f.prop, f.confidence, 'UNA_FUENTE'));
    }
  }

  const mobKindArray = [...mobilityKinds];
  const onlySpeedOrNone = mobKindArray.every(k => k === 'SPEED_SURGE');
  const isUntargetableTravel = ccProtKind === 'UNTARGETABILITY' && !requiresAllyTarget;
  const hasStoppableMove =
    mobKindArray.some(k => k === 'DASH' || k === 'TERRAIN_LEAP') &&
    !isUnstoppableAbility &&
    !isUntargetableTravel;
  const crossesTerrain =
    mobKindArray.includes('BLINK') ||
    mobKindArray.includes('TERRAIN_LEAP') ||
    (mobKindArray.includes('DASH') && /\bterrain|wall\b/i.test(desc));

  const mobility = {
    kinds:
      ddAbility || model
        ? makeField(
            mobKindArray,
            mobKindArray.length === 0 ? 'VERIFIED' : hasBlinkFact || ddFacts.some(f => f.prop === 'DASHES_SELF') ? 'VERIFIED' : 'PARTIALLY_VERIFIED',
            mobKindArray.length === 0 || hasBlinkFact ? 'HIGH' : 'MEDIUM',
            mobSources.length > 0 ? mobSources : baseSources
          )
        : unknownField<MobilityKind[]>(`Sin datos de movilidad para ${normId}:${key}`),
    interruptibleByAntiDash:
      ddAbility || model
        ? makeField(
            hasStoppableMove && !onlySpeedOrNone,
            isUnstoppableAbility || hasBlinkFact ? 'VERIFIED' : 'PARTIALLY_VERIFIED',
            'MEDIUM',
            mobSources.length > 0 ? mobSources : baseSources
          )
        : unknownField<boolean>(`Sin datos de interrumpibilidad para ${normId}:${key}`),
    crossesTerrain:
      ddAbility || model
        ? makeField(crossesTerrain, 'PARTIALLY_VERIFIED', 'MEDIUM', mobSources.length > 0 ? mobSources : baseSources)
        : unknownField<boolean>(`Sin datos de cruce de terreno para ${normId}:${key}`),
  };

  // Crowd control applied & discrepancies
  const ccConflicts: FieldConflict[] = [];
  const ddStatuses = ddFacts.filter(f => f.prop === 'STATUS' && !f.condition).map(f => f.value);
  const modelHardCc = model?.hardCc ?? [];
  const mergedStates = [...new Set([...modelHardCc, ...ddStatuses])];

  for (const disc of slotDiscrepancies) {
    if (disc.class === 'REQUIERE_VERIFICACION' || disc.class === 'DATO_DESACTUALIZADO') {
      const conflict: FieldConflict = {
        fieldPath: `abilities.${key}.crowdControlApplied.states`,
        sources: [
          { sourceId: 'ABILITY_PROFILES', ref: `abilityProfilesData#${normId}.${key}`, value: disc.state },
          { sourceId: 'DDRAGON_DISCREPANCIES', ref: `ddragonDiscrepancies#${disc.champion}.${disc.slot}`, value: disc.class },
        ],
        resolutionRule: `Discrepancia registrada (${disc.class}): ${disc.evidence}`,
      };
      ccConflicts.push(conflict);
      allConflicts.push(conflict);
    }
  }

  const hasSlotRecord = Boolean(ddAbility || model);
  const statusSources = modelFactsMatching(['STATUS']);
  const displaceSources = modelFactsMatching(['DISPLACEMENT', 'DISPLACE_DIRECTION', 'COLLISION_STUN', 'STATUS']);
  const zoneSources = modelFactsMatching(
    model?.zone?.interceptsDashes || model?.zone?.crossingStun || model?.zone?.slows || model?.zone?.damages
      ? ['ZONE', 'INTERCEPTS_DASHES', 'GROUNDS_ZONE', 'ACTS_AS_TERRAIN', 'STATUS', 'DAMAGE']
      : ['ZONE', 'INTERCEPTS_DASHES', 'GROUNDS_ZONE', 'ACTS_AS_TERRAIN']
  );

  const crowdControlApplied = {
    states: hasSlotRecord
      ? makeField(
          mergedStates,
          ccConflicts.length > 0 ? 'CONFLICTING' : model?.facts.some(f => f.prop === 'STATUS' && f.validation === 'CONFIRMADO_POR_DOS_FUENTES') ? 'VERIFIED' : mergedStates.length > 0 ? 'PARTIALLY_VERIFIED' : 'VERIFIED',
          ccConflicts.length > 0 ? 'LOW' : mergedStates.length > 0 ? 'MEDIUM' : 'HIGH',
          statusSources,
          ccConflicts
        )
      : unknownField<string[]>(`Sin datos de CC aplicado para ${normId}:${key}`),
    appliesKnockup: model
      ? makeField(Boolean(model.appliesKnockup), 'PARTIALLY_VERIFIED', 'MEDIUM', statusSources)
      : ddAbility
      ? makeField(mergedStates.includes('KNOCKUP'), 'PARTIALLY_VERIFIED', 'MEDIUM', statusSources)
      : unknownField<boolean>(`Sin datos de knockup para ${normId}:${key}`),
    isAreaOfEffect: model
      ? makeField(Boolean(model.aoe), 'PARTIALLY_VERIFIED', 'MEDIUM', baseSources)
      : unknownField<boolean>(`Sin datos de AoE para ${normId}:${key}`),
    reliable: model
      ? makeField(Boolean(model.reliable), 'PARTIALLY_VERIFIED', 'MEDIUM', baseSources)
      : ddAbility
      ? makeField(false, 'PARTIALLY_VERIFIED', 'MEDIUM', baseSources)
      : unknownField<boolean>(`Sin datos de fiabilidad para ${normId}:${key}`),
    displacement: model?.displacement
      ? makeField<DisplacementSpec | null>(
          model.displacement,
          model.displacement.direction === 'UNKNOWN' ? 'PARTIALLY_VERIFIED' : 'PARTIALLY_VERIFIED',
          model.displacement.direction === 'UNKNOWN' ? 'LOW' : 'MEDIUM',
          displaceSources
        )
      : ddAbility
      ? makeField<DisplacementSpec | null>(null, 'VERIFIED', 'MEDIUM', baseSources)
      : unknownField<DisplacementSpec | null>(`Sin datos de desplazamiento para ${normId}:${key}`),
    wallStun: hasSlotRecord
      ? makeField(Boolean(model?.displacement?.wallStun), model ? 'PARTIALLY_VERIFIED' : 'VERIFIED', 'MEDIUM', displaceSources)
      : unknownField<boolean>(`Sin datos de wallStun para ${normId}:${key}`),
    groundsTargets: hasSlotRecord
      ? makeField(Boolean(model?.zone?.groundsTargets), 'VERIFIED', 'HIGH', zoneSources)
      : unknownField<boolean>(`Sin datos de grounding para ${normId}:${key}`),
    interceptsDashes: hasSlotRecord
      ? makeField(Boolean(model?.zone?.interceptsDashes), 'VERIFIED', 'HIGH', zoneSources)
      : unknownField<boolean>(`Sin datos de anti-dash para ${normId}:${key}`),
  };

  // Channeling
  const chanSources = modelFactsMatching(['CHANNELED', 'CHANNELED_SPELL']);
  const intChanSources = modelFactsMatching(['INTERRUPTS_CHANNEL', 'INTERRUPTS_TARGET']);
  const channeling = {
    isChanneled: hasSlotRecord
      ? makeField(Boolean(model?.channeled), 'VERIFIED', 'MEDIUM', chanSources)
      : unknownField<boolean>(`Sin datos de canalización para ${normId}:${key}`),
    canBeInterrupted: hasSlotRecord
      ? makeField(Boolean(model?.channeled?.canBeInterrupted), 'PARTIALLY_VERIFIED', 'MEDIUM', chanSources)
      : unknownField<boolean>(`Sin datos de interrupción de canalización para ${normId}:${key}`),
    isDefensiveChannel: hasSlotRecord
      ? makeField(Boolean(model?.channeled?.isDefensive), 'PARTIALLY_VERIFIED', 'MEDIUM', chanSources)
      : unknownField<boolean>(`Sin datos de canalización defensiva para ${normId}:${key}`),
    interruptsEnemyChannel: hasSlotRecord
      ? makeField(Boolean(model?.interruptsChannel), 'VERIFIED', 'MEDIUM', intChanSources)
      : unknownField<boolean>(`Sin datos de corte de canalización para ${normId}:${key}`),
  };

  // Conditional effects & activation requirements
  const conditionalEffects: ConditionalAbilityEffect[] = [];
  if (prof) {
    for (const r of prof.reactsToStates) {
      if (r.abilityKey !== key) continue;
      conditionalEffects.push({
        conditionType: r.conditionType,
        requiredState: String(r.requiredState),
        resultingEffect: r.resultingEffect,
        confidence: 'MEDIUM',
        sources: [{ sourceId: 'ABILITY_PROFILES', version: 'local', ref: `abilityProfilesData#${normId}.reactsToStates(${key})`, method: 'PERFIL_EXISTENTE' }],
      });
    }
    for (const ce of prof.conditionalEffects) {
      if (ce.abilityKey !== key) continue;
      conditionalEffects.push({
        conditionType: 'CONDITIONAL_UPGRADE',
        requiredState: String(ce.triggerState),
        resultingEffect: String(ce.upgradedEffect),
        confidence: 'MEDIUM',
        sources: [{ sourceId: 'ABILITY_PROFILES', version: 'local', ref: `abilityProfilesData#${normId}.conditionalEffects(${key})`, method: 'PERFIL_EXISTENTE' }],
      });
    }
  }
  for (const df of ddFacts) {
    if (df.condition) {
      conditionalEffects.push({
        conditionType: 'DDRAGON_CONDITION',
        resultingEffect: `${df.prop}:${df.value}`,
        confidence: mapFactConfidence(df.confidence),
        sources: [ddSource(df.method, df.value, df.condition)],
      });
    }
  }

  const actCondList = [...new Set([
    ...(model?.requiresTargetState ?? []).map(s => `REQUIRES_TARGET_STATE:${s}`),
    ...(model?.hasActivationCondition ? ['HAS_ACTIVATION_CONDITION'] : []),
  ])];
  const activationConditions = hasSlotRecord
    ? makeField(actCondList, 'PARTIALLY_VERIFIED', 'MEDIUM', modelFactsMatching(['REQUIRES_TARGET_STATE', 'ACTIVATION_CONDITION']))
    : unknownField<string[]>(`Sin datos de condiciones de activación para ${normId}:${key}`);

  // Damage on ability
  const dmgTypes = [...new Set(ddFacts.filter(f => f.prop === 'DAMAGE').map(f => f.value as 'PHYSICAL' | 'MAGIC' | 'TRUE'))];
  const dmgSources = ddFacts.filter(f => f.prop === 'DAMAGE').map(f => ddSource(f.method, f.value));
  const abilityPercentHp = PERCENT_MAX_HP_RE.test(desc);
  const damage = {
    types: ddAbility
      ? makeField(dmgTypes, 'VERIFIED', 'HIGH', dmgSources.length ? dmgSources : [ddSource('OFFICIAL_DESCRIPTION', dmgTypes)])
      : unknownField<('PHYSICAL' | 'MAGIC' | 'TRUE')[]>(`Sin datos de tipo de daño para ${normId}:${key}`),
    percentMaxHp: ddAbility
      ? makeField(abilityPercentHp, 'PARTIALLY_VERIFIED', 'MEDIUM', [ddSource('PERCENT_HP_PATTERN', abilityPercentHp)])
      : unknownField<boolean>(`Sin datos de % vida para ${normId}:${key}`),
    trueDamage: ddAbility
      ? makeField(dmgTypes.includes('TRUE'), 'VERIFIED', 'HIGH', dmgSources.length ? dmgSources : [ddSource('DAMAGE_TAG_CHECK', dmgTypes.includes('TRUE'))])
      : unknownField<boolean>(`Sin datos de daño verdadero para ${normId}:${key}`),
  };

  // Healing vs Shielding (strictly separated)
  const hasHealText = HEAL_TEXT_RE.test(desc);
  const hasShieldText = SHIELD_TEXT_RE.test(desc) && ccProtKind !== 'SPELL_SHIELD';
  const isPureSelfHealOrShield = Boolean(ddAbility?.selfCast) || !allyDescMatch;
  const sustainAndMitigation = {
    healsSelf: ddAbility
      ? makeField(hasHealText && isPureSelfHealOrShield, 'PARTIALLY_VERIFIED', hasHealText ? 'MEDIUM' : 'HIGH', [ddSource('HEAL_PATTERN', hasHealText)])
      : unknownField<boolean>(`Sin datos de autocuración para ${normId}:${key}`),
    healsAllies: ddAbility
      ? makeField(hasHealText && allyDescMatch, 'PARTIALLY_VERIFIED', hasHealText && allyDescMatch ? 'MEDIUM' : 'HIGH', [ddSource('ALLY_HEAL_PATTERN', hasHealText && allyDescMatch)])
      : unknownField<boolean>(`Sin datos de curación a aliados para ${normId}:${key}`),
    shieldsSelf: ddAbility
      ? makeField(hasShieldText && isPureSelfHealOrShield, 'PARTIALLY_VERIFIED', hasShieldText ? 'MEDIUM' : 'HIGH', [ddSource('SHIELD_PATTERN', hasShieldText)])
      : unknownField<boolean>(`Sin datos de autoescudo para ${normId}:${key}`),
    shieldsAllies: ddAbility
      ? makeField(
          (hasShieldText || ccProtKind === 'SPELL_SHIELD') && allyDescMatch && (SHIELD_TEXT_RE.test(desc) || prof?.spellShield?.abilityKey === key && prof.spellShield.shieldType === 'BLACK_SHIELD'),
          'PARTIALLY_VERIFIED',
          'MEDIUM',
          [ddSource('ALLY_SHIELD_PATTERN', allyDescMatch)]
        )
      : unknownField<boolean>(`Sin datos de escudo a aliados para ${normId}:${key}`),
  };

  // Target scope (explicitly UNKNOWN when neither selfCast nor ally/enemy delivery is established)
  let resolvedTargetScope: TargetScope | 'UNKNOWN' = 'UNKNOWN';
  if (model?.zone?.actsAsTerrain && !dmgTypes.length && mergedStates.length === 0) {
    resolvedTargetScope = 'TERRAIN';
  } else if (isAllyProtectedByRescue || sustainAndMitigation.healsAllies.value === true || sustainAndMitigation.shieldsAllies.value === true) {
    resolvedTargetScope = dmgTypes.length > 0 || mergedStates.length > 0 ? 'MIXED' : 'ALLY';
  } else if (model?.selfCast && dmgTypes.length === 0 && mergedStates.length === 0 && !model?.zone?.interceptsDashes && !model?.zone?.groundsTargets) {
    resolvedTargetScope = 'SELF';
  } else if (model?.zone || deliveryList.includes('AREA') || deliveryList.includes('GROUND_AREA') || deliveryList.includes('AURA') || model?.aoe) {
    resolvedTargetScope = 'AREA';
  } else if (dmgTypes.length > 0 || mergedStates.length > 0 || deliveryList.includes('TARGETED') || deliveryList.includes('PROJECTILE') || deliveryList.includes('SKILLSHOT') || deliveryList.includes('POINT_CLICK')) {
    resolvedTargetScope = 'ENEMY';
  }

  const targetScope: SourcedField<TargetScope> =
    resolvedTargetScope === 'UNKNOWN'
      ? unknownField(`Alcance de objetivo no determinado en ${normId}:${key}`, baseSources)
      : makeField(
          resolvedTargetScope,
          ddAbility ? 'PARTIALLY_VERIFIED' : 'PARTIALLY_VERIFIED',
          'MEDIUM',
          baseSources
        );

  const selfCostFact = ddFacts.find(f => f.prop === 'SELF_COST' || f.prop === 'SELF_DAMAGE');

  return {
    key,
    name,
    officialRef: ddRef,
    targetScope,
    deliveryKinds,
    rangeBurn,
    cooldownBurn,
    mobility,
    crowdControlApplied,
    ccProtection,
    channeling,
    conditionalEffects,
    activationConditions,
    damage,
    sustainAndMitigation,
    zone: hasSlotRecord
      ? makeField<ZoneSpec | null>(model?.zone ?? null, model ? 'PARTIALLY_VERIFIED' : 'VERIFIED', 'MEDIUM', zoneSources)
      : unknownField<ZoneSpec | null>(`Sin datos de zona para ${normId}:${key}`),
    specialMechanics: {
      delaysDeath: hasSlotRecord
        ? makeField<{ savesOnTakedown: boolean } | null>(model?.delaysDeath ?? null, model?.delaysDeath ? 'PARTIALLY_VERIFIED' : 'VERIFIED', 'MEDIUM', modelFactsMatching(['DELAYSDEATH']))
        : unknownField<{ savesOnTakedown: boolean } | null>(`Sin datos de delaysDeath para ${normId}:${key}`),
      takedownReset: hasSlotRecord
        ? makeField(Boolean(model?.takedownReset), model ? 'PARTIALLY_VERIFIED' : 'VERIFIED', 'MEDIUM', modelFactsMatching(['TAKEDOWNRESET']))
        : unknownField<boolean>(`Sin datos de reset para ${normId}:${key}`),
      recastable: hasSlotRecord
        ? makeField(Boolean(model?.recastable), 'VERIFIED', 'MEDIUM', modelFactsMatching(['RECAST']))
        : unknownField<boolean>(`Sin datos de recast para ${normId}:${key}`),
      selfCostOrDamage: ddAbility
        ? makeField(selfCostFact ? `${selfCostFact.prop}:${selfCostFact.value}` : null, 'VERIFIED', 'MEDIUM', selfCostFact ? [ddSource(selfCostFact.method, selfCostFact.value, selfCostFact.condition, selfCostFact.prop)] : slotRefFallback)
        : unknownField<string | null>(`Sin datos de autocoste para ${normId}:${key}`),
    },
  };
}

function laneField<T>(val: T | undefined, ref: string, noteIfMissing: string): SourcedField<T> {
  if (val === undefined) {
    return unknownField(noteIfMissing, [
      { sourceId: 'LANE_PROFILES', version: '16.19.1', ref, method: 'LANE_PROFILE_ABSENT' },
    ]);
  }
  return makeField(val, 'PARTIALLY_VERIFIED', 'MEDIUM', [
    { sourceId: 'LANE_PROFILES', version: '16.19.1', ref, method: 'PRIOR_STRATEGIC_PROFILE', rawValue: val },
  ]);
}

function countVerificationStatuses(ir: Omit<CanonicalChampionIR, 'verificationSummary'>): Record<VerificationStatus, number> {
  const counts: Record<VerificationStatus, number> = {
    VERIFIED: 0,
    PARTIALLY_VERIFIED: 0,
    UNKNOWN: 0,
    CONFLICTING: 0,
  };
  const visit = (obj: unknown): void => {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
      for (const item of obj) visit(item);
      return;
    }
    const rec = obj as Record<string, unknown>;
    if ('status' in rec && 'sources' in rec && 'value' in rec && typeof rec.status === 'string') {
      const st = rec.status as VerificationStatus;
      if (st in counts) counts[st]++;
      return;
    }
    for (const v of Object.values(rec)) visit(v);
  };
  visit(ir);
  return counts;
}

/**
 * Compiles one champion's CanonicalChampionIR from all verified/fallback knowledge layers.
 * Does NOT alter any external cache or mutate inputs.
 */
export function compileCanonicalChampion(championIdOrName: string): CanonicalChampionIR {
  const normId = normKey(championIdOrName);
  const rosterChamp = ROSTER_BY_NORM.get(normId);
  const ddChamp = DD_BY_NORM.get(normId);
  const prof = PROF_BY_NORM.get(normId);
  const cap: ChampionCapabilities = CAPABILITY_REGISTRY[normId] ?? DEFAULT_CAPABILITIES;
  const hasCap = Boolean(CAPABILITY_REGISTRY[normId]);
  const lane: ChampionLaneProfile | undefined = LANE_PROFILES_REGISTRY[normId];
  const roleProf = CHAMPION_ROLE_PROFILES[normId];
  const models = getAbilityModels(normId);
  const mobGuard = getAbilityMobilityGuardProfile(normId);
  const allConflicts: FieldConflict[] = [];

  const championId = rosterChamp?.id ?? ddChamp?.key ?? championIdOrName;
  const championName = rosterChamp?.name ?? ddChamp?.name ?? championIdOrName;
  const title = ddChamp?.title ?? rosterChamp?.title ?? '';
  const tags = ddChamp?.tags ?? rosterChamp?.tags ?? [];

  const resourceType: SourcedField<string> = ddChamp?.partype
    ? makeField(ddChamp.partype, 'VERIFIED', 'HIGH', [
        { sourceId: 'DATA_DRAGON', version: DATA_DRAGON_VERSION, ref: ddChamp.ref ?? `ddragon#${championId}`, method: 'OFFICIAL_PARTYPE', rawValue: ddChamp.partype },
      ])
    : unknownField(`Sin partype oficial en Data Dragon para ${championId}`);

  // Attack profile + canonical range conflict detection
  const canonicalRange = CANONICAL_ATTACK_RANGES[normId];
  const capRange = cap.attackRange;
  const rangeConflicts: FieldConflict[] = [];
  if (hasCap && canonicalRange !== undefined && canonicalRange !== capRange) {
    const c: FieldConflict = {
      fieldPath: 'attackProfile.baseRange',
      sources: [
        { sourceId: 'CAPABILITY_REGISTRY', ref: `CANONICAL_ATTACK_RANGES[${normId}]`, value: canonicalRange },
        { sourceId: 'CAPABILITY_REGISTRY', ref: `CAPABILITY_REGISTRY[${normId}].attackRange`, value: capRange },
      ],
      resolutionRule: 'Se prioriza CANONICAL_ATTACK_RANGES (Data Dragon 16.19.1) preservando el conflicto con attackRange del registro.',
    };
    rangeConflicts.push(c);
    allConflicts.push(c);
  }
  const baseRangeVal = canonicalRange ?? (hasCap ? capRange : undefined);
  const earlyRangeVal = cap.attackProfile?.earlyRange ?? baseRangeVal;
  const tfRangeVal = cap.attackProfile?.teamfightRange ?? baseRangeVal;
  const isMeleeEarlyVal = cap.attackProfile ? cap.attackProfile.isMeleeEarly : hasCap ? cap.isMelee : undefined;
  const isMeleeTfVal = cap.attackProfile ? cap.attackProfile.isMeleeTeamfight : hasCap ? cap.isMelee : undefined;

  const capRangeSrc: EvidenceSource = {
    sourceId: 'CAPABILITY_REGISTRY',
    version: '16.19.1',
    ref: `CAPABILITY_REGISTRY[${normId}].attackRange`,
    method: 'CANONICAL_RANGE',
    rawValue: baseRangeVal,
  };

  const attackProfile = {
    baseRange:
      baseRangeVal !== undefined
        ? makeField(baseRangeVal, rangeConflicts.length ? 'CONFLICTING' : canonicalRange !== undefined && hasCap ? 'VERIFIED' : 'PARTIALLY_VERIFIED', rangeConflicts.length ? 'MEDIUM' : 'HIGH', [capRangeSrc], rangeConflicts)
        : unknownField<number>(`Rango base desconocido para ${championId}`),
    earlyRange:
      earlyRangeVal !== undefined
        ? makeField(earlyRangeVal, 'PARTIALLY_VERIFIED', 'MEDIUM', [capRangeSrc])
        : unknownField<number>(`Rango temprano desconocido para ${championId}`),
    teamfightRange:
      tfRangeVal !== undefined
        ? makeField(tfRangeVal, 'PARTIALLY_VERIFIED', 'MEDIUM', [capRangeSrc])
        : unknownField<number>(`Rango de pelea grupal desconocido para ${championId}`),
    isMeleeBase:
      hasCap
        ? makeField(cap.isMelee, 'PARTIALLY_VERIFIED', 'HIGH', [capRangeSrc])
        : unknownField<boolean>(`Clasificación melee base desconocida para ${championId}`),
    isMeleeEarly:
      isMeleeEarlyVal !== undefined
        ? makeField(isMeleeEarlyVal, 'PARTIALLY_VERIFIED', 'HIGH', [capRangeSrc])
        : unknownField<boolean>(`Clasificación melee temprana desconocida para ${championId}`),
    isMeleeTeamfight:
      isMeleeTfVal !== undefined
        ? makeField(isMeleeTfVal, 'PARTIALLY_VERIFIED', 'HIGH', [capRangeSrc])
        : unknownField<boolean>(`Clasificación melee teamfight desconocida para ${championId}`),
  };

  // Compile all 5 ability slots P/Q/W/E/R
  const abilities = {} as Record<AbilityKey, CanonicalAbilityIR>;
  for (const key of ABILITY_KEYS) {
    const ddAb = ddChamp?.abilities.find(a => a.slot === key);
    const model = models.find(m => m.key === key);
    abilities[key] = compileAbilitySlot(normId, key, ddAb, model, prof, allConflicts, Boolean(cap.mobility.requiresAllyTarget));
  }

  // Mobility & CC protection summary derived strictly at ability level
  const abilityList = ABILITY_KEYS.map(k => abilities[k]);
  const mobilityKindsPresent = [...new Set(abilityList.flatMap(a => (a.mobility.kinds.value === 'UNKNOWN' ? [] : a.mobility.kinds.value)))];
  const stoppableDashKeys = abilityList
    .filter(a => {
      const ks = a.mobility.kinds.value === 'UNKNOWN' ? [] : a.mobility.kinds.value;
      return (ks.includes('DASH') || ks.includes('TERRAIN_LEAP')) && a.mobility.interruptibleByAntiDash.value === true;
    })
    .map(a => a.key);
  const unstoppableChargeKeys = abilityList
    .filter(a => a.mobility.kinds.value !== 'UNKNOWN' && a.mobility.kinds.value.includes('UNSTOPPABLE_CHARGE'))
    .map(a => a.key);
  const blinkKeys = abilityList
    .filter(a => a.mobility.kinds.value !== 'UNKNOWN' && a.mobility.kinds.value.includes('BLINK'))
    .map(a => a.key);
  const terrainLeapKeys = abilityList
    .filter(a => a.mobility.kinds.value !== 'UNKNOWN' && a.mobility.kinds.value.includes('TERRAIN_LEAP'))
    .map(a => a.key);
  const speedSurgeKeys = abilityList
    .filter(a => a.mobility.kinds.value !== 'UNKNOWN' && a.mobility.kinds.value.includes('SPEED_SURGE'))
    .map(a => a.key);

  const sustainedCCImmunityKeys = abilityList
    .filter(a => a.ccProtection.kind.value === 'TOTAL_IMMUNITY')
    .map(a => a.key);
  const spellShieldKeys = abilityList
    .filter(a => a.ccProtection.kind.value === 'SPELL_SHIELD' || a.ccProtection.kind.notes?.some(n => n.includes('SPELL_SHIELD')))
    .map(a => a.key);
  const cleanseKeys = abilityList.filter(a => a.ccProtection.kind.value === 'CLEANSE').map(a => a.key);
  const parryKeys = abilityList.filter(a => a.ccProtection.kind.value === 'SPELL_PARRY').map(a => a.key);
  const invulnerabilityKeys = abilityList
    .filter(a => a.ccProtection.kind.value === 'INVULNERABILITY' || a.ccProtection.kind.notes?.some(n => n.includes('INVULNERABILITY')))
    .map(a => a.key);
  const untargetabilityKeys = abilityList
    .filter(a => a.ccProtection.kind.value === 'UNTARGETABILITY' || a.ccProtection.kind.notes?.some(n => n.includes('UNTARGETABILITY')))
    .map(a => a.key);
  const passiveAbsorptionKeys = abilityList.filter(a => a.ccProtection.kind.value === 'PASSIVE_ABSORPTION').map(a => a.key);
  const allyProtectionKeys = abilityList.filter(a => a.ccProtection.protectsAllies.value === true).map(a => a.key);
  const selfOnlyProtectionKeys = abilityList
    .filter(a => a.ccProtection.kind.value !== 'NONE' && a.ccProtection.kind.value !== 'UNKNOWN' && a.ccProtection.protectsAllies.value !== true)
    .map(a => a.key);

  // Detect dash & blink conflicts between CAPABILITY_REGISTRY and ability-level evidence
  const abilityHasDashMove = stoppableDashKeys.length > 0 || unstoppableChargeKeys.length > 0 || terrainLeapKeys.length > 0;
  const dashConflicts: FieldConflict[] = [];
  if (hasCap && cap.mobility.hasDashes !== abilityHasDashMove && !(cap.mobility.hasLinearCharge && unstoppableChargeKeys.length > 0)) {
    const c: FieldConflict = {
      fieldPath: 'abilityMobilitySummary.hasAnyStoppableDash',
      sources: [
        { sourceId: 'CAPABILITY_REGISTRY', ref: `CAPABILITY_REGISTRY[${normId}].mobility.hasDashes`, value: cap.mobility.hasDashes },
        { sourceId: 'ABILITY_MODELS', ref: `abilityModels[${normId}].selfDash`, value: abilityHasDashMove },
      ],
      resolutionRule: 'Se conserva el conflicto: abilityModels/Data Dragon distinguen dashes por slot mientras CAPABILITY_REGISTRY conserva el flag global.',
    };
    dashConflicts.push(c);
    allConflicts.push(c);
  }

  // Detect CC immunity conflicts between CAPABILITY_REGISTRY.defensive.hasCCImmunity and ability-level guards
  const ccImmConflicts: FieldConflict[] = [];
  const hasAnyCCGuardOrUnstoppable =
    sustainedCCImmunityKeys.length > 0 ||
    unstoppableChargeKeys.length > 0 ||
    parryKeys.length > 0 ||
    passiveAbsorptionKeys.length > 0 ||
    abilityList.some(a => a.ccProtection.kind.value === 'UNSTOPPABLE_DURING_CAST');
  if (hasCap && cap.defensive.hasCCImmunity !== mobGuard.hasSustainedCCImmunity && (cap.defensive.hasCCImmunity || hasAnyCCGuardOrUnstoppable)) {
    const c: FieldConflict = {
      fieldPath: 'abilityMobilitySummary.hasSustainedCCImmunity',
      sources: [
        { sourceId: 'CAPABILITY_REGISTRY', ref: `CAPABILITY_REGISTRY[${normId}].defensive.hasCCImmunity`, value: cap.defensive.hasCCImmunity },
        {
          sourceId: 'ABILITY_PROFILES',
          ref: `abilityMobilityGuardProfile[${normId}].hasSustainedCCImmunity`,
          value: mobGuard.hasSustainedCCImmunity,
        },
      ],
      resolutionRule:
        'hasSustainedCCImmunity refleja únicamente inmunidad sostenida real (TOTAL_IMMUNITY); guardias puntuales (UNSTOPPABLE_DURING_CAST, PARRY, PASSIVE_ABSORPTION, SPELL_SHIELD) permanecen acotadas a su habilidad.',
    };
    ccImmConflicts.push(c);
    allConflicts.push(c);
  }

  const mobSummarySources: EvidenceSource[] = [
    { sourceId: 'ABILITY_MODELS', version: DATA_DRAGON_VERSION, ref: `abilityModels#${normId}`, method: 'ABILITY_MOBILITY_GUARD' },
    ...(hasCap ? [{ sourceId: 'CAPABILITY_REGISTRY' as const, version: '16.19.1', ref: `CAPABILITY_REGISTRY[${normId}].mobility`, method: 'REGISTRY_CAPABILITY' }] : []),
  ];

  const hasChampAbilityEvidence = Boolean(ddChamp || models.length > 0 || hasCap);
  const capLinearCharge = Boolean(cap.mobility.hasLinearCharge);
  const hasLinearChargeVal = hasCap ? capLinearCharge : unstoppableChargeKeys.length > 0;
  const capStoppableDash = Boolean(
    hasCap &&
    (cap.mobility.hasDashes || cap.mobility.hasLinearCharge) &&
    !cap.mobility.requiresAllyTarget &&
    unstoppableChargeKeys.length === 0 &&
    !mobGuard.hasSustainedCCImmunity
  );
  const hasAnyStoppableDashVal = stoppableDashKeys.length > 0 || capStoppableDash;
  const hasAllDashesUnstoppableVal =
    (unstoppableChargeKeys.length > 0 && !hasAnyStoppableDashVal) ||
    (!hasAnyStoppableDashVal && mobGuard.hasAllDashesUnstoppable);

  const abilityMobilitySummary = hasChampAbilityEvidence
    ? {
        mobilityKindsPresent: makeField(mobilityKindsPresent, ddChamp ? 'PARTIALLY_VERIFIED' : 'UNKNOWN', ddChamp ? 'MEDIUM' : 'NONE', mobSummarySources),
        stoppableDashKeys: makeField(stoppableDashKeys, dashConflicts.length ? 'CONFLICTING' : 'VERIFIED', dashConflicts.length ? 'MEDIUM' : 'HIGH', mobSummarySources, dashConflicts),
        unstoppableChargeKeys: makeField(unstoppableChargeKeys, 'VERIFIED', 'HIGH', mobSummarySources),
        blinkKeys: makeField(blinkKeys, 'VERIFIED', 'HIGH', mobSummarySources),
        terrainLeapKeys: makeField(terrainLeapKeys, 'PARTIALLY_VERIFIED', 'MEDIUM', mobSummarySources),
        speedSurgeKeys: makeField(speedSurgeKeys, 'PARTIALLY_VERIFIED', 'MEDIUM', mobSummarySources),
        hasAnyStoppableDash: makeField(
          hasAnyStoppableDashVal,
          dashConflicts.length ? 'CONFLICTING' : 'VERIFIED',
          dashConflicts.length ? 'MEDIUM' : 'HIGH',
          mobSummarySources,
          dashConflicts
        ),
        hasAllDashesUnstoppable: makeField(hasAllDashesUnstoppableVal, 'VERIFIED', 'HIGH', mobSummarySources),
        hasSustainedCCImmunity: makeField(
          mobGuard.hasSustainedCCImmunity,
          ccImmConflicts.length ? 'CONFLICTING' : 'VERIFIED',
          'HIGH',
          mobSummarySources,
          ccImmConflicts
        ),
        hasLinearCharge: hasCap || unstoppableChargeKeys.length > 0
          ? makeField(
              hasLinearChargeVal,
              capLinearCharge && unstoppableChargeKeys.length > 0 ? 'VERIFIED' : 'PARTIALLY_VERIFIED',
              'MEDIUM',
              mobSummarySources
            )
          : unknownField<boolean>(`Sin evidencia de carga lineal para ${championId}`),
        requiresAllyTarget: hasCap
          ? makeField(Boolean(cap.mobility.requiresAllyTarget), 'PARTIALLY_VERIFIED', 'MEDIUM', mobSummarySources)
          : unknownField<boolean>(`Sin evidencia de movilidad dependiente de aliado para ${championId}`),
        dashIntensity: hasCap
          ? makeField(cap.mobility.dashIntensity, 'PARTIALLY_VERIFIED', 'MEDIUM', mobSummarySources)
          : unknownField<'NONE' | 'LOW' | 'MEDIUM' | 'HIGH'>(`Sin intensidad de dash para ${championId}`),
        sustainedCCImmunityKeys: makeField(sustainedCCImmunityKeys, 'VERIFIED', 'HIGH', mobSummarySources),
        spellShieldKeys: makeField(spellShieldKeys, 'VERIFIED', 'HIGH', mobSummarySources),
        cleanseKeys: makeField(cleanseKeys, 'VERIFIED', 'HIGH', mobSummarySources),
        parryKeys: makeField(parryKeys, 'VERIFIED', 'HIGH', mobSummarySources),
        invulnerabilityKeys: makeField(invulnerabilityKeys, 'VERIFIED', 'HIGH', mobSummarySources),
        untargetabilityKeys: makeField(untargetabilityKeys, 'VERIFIED', 'HIGH', mobSummarySources),
        passiveAbsorptionKeys: makeField(passiveAbsorptionKeys, 'VERIFIED', 'HIGH', mobSummarySources),
        allyProtectionKeys: makeField(allyProtectionKeys, 'PARTIALLY_VERIFIED', 'MEDIUM', mobSummarySources),
        selfOnlyProtectionKeys: makeField(selfOnlyProtectionKeys, 'PARTIALLY_VERIFIED', 'MEDIUM', mobSummarySources),
      }
    : {
        mobilityKindsPresent: unknownField<MobilityKind[]>(`Sin evidencia de movilidad para ${championId}`),
        stoppableDashKeys: unknownField<AbilityKey[]>(`Sin evidencia de dashes para ${championId}`),
        unstoppableChargeKeys: unknownField<AbilityKey[]>(`Sin evidencia de cargas imparables para ${championId}`),
        blinkKeys: unknownField<AbilityKey[]>(`Sin evidencia de blinks para ${championId}`),
        terrainLeapKeys: unknownField<AbilityKey[]>(`Sin evidencia de saltos de terreno para ${championId}`),
        speedSurgeKeys: unknownField<AbilityKey[]>(`Sin evidencia de velocidad para ${championId}`),
        hasAnyStoppableDash: unknownField<boolean>(`Sin evidencia de dash interrumpible para ${championId}`),
        hasAllDashesUnstoppable: unknownField<boolean>(`Sin evidencia de dashes imparables para ${championId}`),
        hasSustainedCCImmunity: unknownField<boolean>(`Sin evidencia de inmunidad sostenida a CC para ${championId}`),
        hasLinearCharge: unknownField<boolean>(`Sin evidencia de carga lineal para ${championId}`),
        requiresAllyTarget: unknownField<boolean>(`Sin evidencia de movilidad dependiente de aliado para ${championId}`),
        dashIntensity: unknownField<'NONE' | 'LOW' | 'MEDIUM' | 'HIGH'>(`Sin intensidad de dash para ${championId}`),
        sustainedCCImmunityKeys: unknownField<AbilityKey[]>(`Sin evidencia de inmunidad sostenida para ${championId}`),
        spellShieldKeys: unknownField<AbilityKey[]>(`Sin evidencia de escudos de hechizo para ${championId}`),
        cleanseKeys: unknownField<AbilityKey[]>(`Sin evidencia de limpieza para ${championId}`),
        parryKeys: unknownField<AbilityKey[]>(`Sin evidencia de parry para ${championId}`),
        invulnerabilityKeys: unknownField<AbilityKey[]>(`Sin evidencia de invulnerabilidad para ${championId}`),
        untargetabilityKeys: unknownField<AbilityKey[]>(`Sin evidencia de intargetabilidad para ${championId}`),
        passiveAbsorptionKeys: unknownField<AbilityKey[]>(`Sin evidencia de absorción pasiva para ${championId}`),
        allyProtectionKeys: unknownField<AbilityKey[]>(`Sin evidencia de protección a aliados para ${championId}`),
        selfOnlyProtectionKeys: unknownField<AbilityKey[]>(`Sin evidencia de autoprotección para ${championId}`),
      };

  // Crowd control summary
  const allCcStates = new Set(abilityList.flatMap(a => (a.crowdControlApplied.states.value === 'UNKNOWN' ? [] : a.crowdControlApplied.states.value)));
  const ccField = (capVal: boolean, propName: string, stateMatch?: string): SourcedField<boolean> => {
    const secSrc: EvidenceSource | null =
      stateMatch && hasChampAbilityEvidence
        ? { sourceId: 'ABILITY_MODELS', version: DATA_DRAGON_VERSION, ref: `abilityModels#${normId}.hardCc`, method: 'MODEL_CC_MATCH', rawValue: allCcStates.has(stateMatch) }
        : null;
    const secVal = stateMatch && hasChampAbilityEvidence ? allCcStates.has(stateMatch) : null;
    const compiled = compileBoolFromCapAndEvidence(
      `crowdControlSummary.${propName}`,
      hasCap,
      capVal,
      `CAPABILITY_REGISTRY[${normId}].crowdControl.${propName}`,
      secVal,
      secSrc,
      `Discrepancia en ${propName}: se conserva el valor del registro de capacidades (p.ej. desplazamientos/devour/grounding) junto con la evidencia textual de slots.`,
      allConflicts
    );
    if (compiled.status === 'CONFLICTING' && hasCap) {
      compiled.value = capVal;
    }
    return compiled;
  };

  const HARD_CC_STATES = new Set(['STUN', 'ROOT', 'SUPPRESSION', 'KNOCKUP', 'POLYMORPH', 'FEAR', 'CHARM', 'TAUNT', 'SLEEP']);
  const rCcStates = abilities.R.crowdControlApplied.states;
  const hardCcUltField: SourcedField<boolean> =
    rCcStates.value === 'UNKNOWN'
      ? unknownField<boolean>(`Sin datos de CC en R para ${championId}`)
      : makeField(
          rCcStates.value.some(s => HARD_CC_STATES.has(s)),
          rCcStates.status === 'VERIFIED' ? 'VERIFIED' : 'PARTIALLY_VERIFIED',
          rCcStates.confidence === 'HIGH' ? 'HIGH' : 'MEDIUM',
          rCcStates.sources
        );

  const crowdControlSummary = {
    knockup: ccField(cap.crowdControl.hasKnockup, 'hasKnockup', 'KNOCKUP'),
    suppression: ccField(cap.crowdControl.hasSuppression, 'hasSuppression', 'SUPPRESSION'),
    silence: ccField(cap.crowdControl.hasSilence, 'hasSilence', 'SILENCE'),
    grounding: ccField(cap.crowdControl.hasGrounding, 'hasGrounding', 'GROUND'),
    hook: ccField(cap.crowdControl.hasHook, 'hasHook'),
    wallStun: ccField(cap.crowdControl.hasWallStun, 'hasWallStun'),
    perimeterStun: ccField(Boolean(cap.crowdControl.hasPerimeterStun), 'hasPerimeterStun'),
    banishToRealm: ccField(Boolean(cap.crowdControl.hasBanishToRealm), 'hasBanishToRealm'),
    disengagePeel: ccField(Boolean(cap.crowdControl.hasDisengagePeel), 'hasDisengagePeel'),
    antiDashZone: ccField(Boolean(cap.crowdControl.createsAntiDashZone), 'createsAntiDashZone'),
    pointAndClickCC: ccField(Boolean(cap.crowdControl.hasPointAndClickCC), 'hasPointAndClickCC'),
    blind: ccField(Boolean(cap.crowdControl.hasBlind), 'hasBlind', 'BLIND'),
    channelInterrupt: ccField(Boolean(cap.crowdControl.hasChannelInterrupt), 'hasChannelInterrupt'),
    hardCcUlt: hardCcUltField,
  };

  // Damage profile & sustained anti-tank separation
  const ddDealsTrue = abilityList.some(a => a.damage.trueDamage.value === true);
  const dealsTrueField = compileBoolFromCapAndEvidence(
    'damageProfile.dealsTrue',
    hasCap,
    cap.damageProfile.dealsTrue,
    `CAPABILITY_REGISTRY[${normId}].damageProfile.dealsTrue`,
    ddChamp ? ddDealsTrue : null,
    ddChamp ? { sourceId: 'DATA_DRAGON', version: DATA_DRAGON_VERSION, ref: ddChamp.ref ?? `ddragon#${championId}`, method: 'DAMAGE_TRUE_TAG', rawValue: ddDealsTrue } : null,
    'CAPABILITY_REGISTRY incluye fuentes pasivas/condicionales o reactivas de daño verdadero que los tags aislados de hechizos Data Dragon no siempre exponen.',
    allConflicts
  );

  // Preserve CAPABILITY_REGISTRY value for dealsTrue when conflict arises (e.g. Camille Q2 / Ahri Q2 / Fiora P/R)
  if (dealsTrueField.status === 'CONFLICTING') {
    dealsTrueField.value = cap.damageProfile.dealsTrue;
  }

  const cadenceVal: DamageCadence = cap.offensive.isOnHitHypercarry
    ? 'ON_HIT_HYPERCARRY'
    : cap.offensive.isAutoAttackReliant
    ? 'AUTO_ATTACK_SUSTAINED'
    : cap.damageProfile.dealsPhysical && cap.damageProfile.dealsMagic
    ? 'HYBRID'
    : 'SPELL_BURST_OR_ROTATION';

  const sustainedAntiTankVal = Boolean(
    !cap.utility.inflatedResistancesTank &&
      (isMajorTrueDamageThreat(cap) ||
        (cap.offensive.hasPercentMaxHp &&
          !(cap.isMelee && cap.offensive.hasDelayedExecute && !cap.offensive.isAutoAttackReliant) &&
          (lane?.latePower !== 'LOW' || cap.offensive.isAutoAttackReliant)) ||
        (cap.offensive.hasResistanceSteal && lane?.latePower !== 'LOW') ||
        (cap.damageProfile.primaryStyle === 'MIXED' && cap.offensive.isOnHitHypercarry && cap.offensive.isAutoAttackReliant))
  );

  const capDmgSrc: EvidenceSource = {
    sourceId: 'CAPABILITY_REGISTRY',
    version: '16.19.1',
    ref: `CAPABILITY_REGISTRY[${normId}].damageProfile`,
    method: 'REGISTRY_CAPABILITY',
  };

  const damageProfile = {
    primaryStyle: hasCap
      ? makeField<DamageCategory>(cap.damageProfile.primaryStyle, 'PARTIALLY_VERIFIED', 'MEDIUM', [capDmgSrc])
      : unknownField<DamageCategory>(`Sin estilo primario de daño en CAPABILITY_REGISTRY para ${championId}`),
    dealsPhysical: hasCap
      ? makeField(cap.damageProfile.dealsPhysical, 'VERIFIED', 'HIGH', [capDmgSrc])
      : unknownField<boolean>(`Sin evidencia de daño físico para ${championId}`),
    dealsMagic: hasCap
      ? makeField(cap.damageProfile.dealsMagic, 'VERIFIED', 'HIGH', [capDmgSrc])
      : unknownField<boolean>(`Sin evidencia de daño mágico para ${championId}`),
    dealsTrue: dealsTrueField,
    sourcesByType: hasCap
      ? makeField<AbilityDamageDetail>(cap.damageProfile.sources, 'PARTIALLY_VERIFIED', 'MEDIUM', [capDmgSrc])
      : unknownField<AbilityDamageDetail>(`Sin desglose de fuentes de daño para ${championId}`),
    cadence: hasCap
      ? makeField(cadenceVal, 'PARTIALLY_VERIFIED', 'MEDIUM', [capDmgSrc])
      : unknownField<DamageCadence>(`Sin cadencia de daño para ${championId}`),
    percentMaxHp: hasCap
      ? makeField(cap.offensive.hasPercentMaxHp, 'PARTIALLY_VERIFIED', 'MEDIUM', [capDmgSrc])
      : unknownField<boolean>(`Sin evidencia de daño porcentual a vida para ${championId}`),
    trueDamageThreat: hasCap
      ? makeField(isMajorTrueDamageThreat(cap), 'PARTIALLY_VERIFIED', 'MEDIUM', [capDmgSrc])
      : unknownField<boolean>(`Sin evidencia de amenaza de daño verdadero para ${championId}`),
    resistanceShredOrSteal:
      hasCap || prof
        ? makeField(Boolean(cap.offensive.hasResistanceSteal || prof?.resistanceShred), 'PARTIALLY_VERIFIED', 'MEDIUM', [capDmgSrc])
        : unknownField<boolean>(`Sin evidencia de reducción de resistencias para ${championId}`),
    shieldBreak:
      hasCap || prof
        ? makeField(Boolean(cap.offensive.hasShieldBreak || prof?.shieldBreak), 'VERIFIED', 'HIGH', [capDmgSrc])
        : unknownField<boolean>(`Sin evidencia de ruptura de escudos para ${championId}`),
    delayedExecute: hasCap
      ? makeField(cap.offensive.hasDelayedExecute, 'PARTIALLY_VERIFIED', 'MEDIUM', [capDmgSrc])
      : unknownField<boolean>(`Sin evidencia de ejecución diferida para ${championId}`),
    sustainedAntiTank:
      hasCap && lane
        ? makeField(sustainedAntiTankVal, 'PARTIALLY_VERIFIED', 'MEDIUM', [capDmgSrc])
        : unknownField<boolean>(`Sin perfil completo para antitanque sostenido de ${championId}`),
  };

  // Survivability: healing vs shielding vs durability strictly separated
  const anySelfHeal = abilityList.some(a => a.sustainAndMitigation.healsSelf.value === true);
  const anyAllyHeal = abilityList.some(a => a.sustainAndMitigation.healsAllies.value === true);
  const anySelfShield = abilityList.some(a => a.sustainAndMitigation.shieldsSelf.value === true);
  const anyAllyShield = abilityList.some(a => a.sustainAndMitigation.shieldsAllies.value === true);

  const survSrc: EvidenceSource = {
    sourceId: 'CAPABILITY_REGISTRY',
    version: '16.19.1',
    ref: `CAPABILITY_REGISTRY[${normId}].defensive`,
    method: 'REGISTRY_CAPABILITY',
  };

  const survivability = {
    inflatedResistancesTank: hasCap
      ? makeField(cap.utility.inflatedResistancesTank, 'PARTIALLY_VERIFIED', 'MEDIUM', [survSrc])
      : unknownField<boolean>(`Sin evidencia de tanque con resistencias infladas para ${championId}`),
    lowMobilitySquishy: hasCap
      ? makeField(cap.utility.lowMobilitySquishy, 'PARTIALLY_VERIFIED', 'MEDIUM', [survSrc])
      : unknownField<boolean>(`Sin evidencia de fragilidad e inmovilidad para ${championId}`),
    selfHealing: ddChamp ? makeField(anySelfHeal, 'PARTIALLY_VERIFIED', 'MEDIUM', mobSummarySources) : unknownField<boolean>(`Sin datos de autocuración para ${championId}`),
    allyHealing: ddChamp ? makeField(anyAllyHeal, 'PARTIALLY_VERIFIED', 'MEDIUM', mobSummarySources) : unknownField<boolean>(`Sin datos de curación aliada para ${championId}`),
    selfShielding: ddChamp ? makeField(anySelfShield || Boolean(cap.defensive.hasPassiveShield), 'PARTIALLY_VERIFIED', 'MEDIUM', [survSrc, ...mobSummarySources]) : unknownField<boolean>(`Sin datos de autoescudo para ${championId}`),
    allyShielding: ddChamp ? makeField(anyAllyShield, 'PARTIALLY_VERIFIED', 'MEDIUM', mobSummarySources) : unknownField<boolean>(`Sin datos de escudo aliado para ${championId}`),
    passiveShield: hasCap
      ? makeField(Boolean(cap.defensive.hasPassiveShield), 'PARTIALLY_VERIFIED', 'MEDIUM', [survSrc])
      : unknownField<boolean>(`Sin evidencia de escudo pasivo para ${championId}`),
    basicAttackImmunity: hasCap
      ? makeField(cap.defensive.hasBasicAttackImmunity, 'PARTIALLY_VERIFIED', 'MEDIUM', [survSrc])
      : unknownField<boolean>(`Sin evidencia de inmunidad a básicos para ${championId}`),
    projectileWall: hasCap
      ? makeField(cap.defensive.hasProjectileWall, 'VERIFIED', 'HIGH', [survSrc])
      : unknownField<boolean>(`Sin evidencia de muro de proyectiles para ${championId}`),
    deathPrevention:
      hasCap || prof
        ? makeField(
            Boolean(
              cap.defensive.hasDeathPrevention ||
                prof?.hasDeathDelay ||
                prof?.invulnerability?.type === 'DEATH_PREVENTION' ||
                abilityList.some(
                  a =>
                    a.ccProtection.kind.value === 'DEATH_PREVENTION' ||
                    (a.specialMechanics.delaysDeath.value !== null && a.specialMechanics.delaysDeath.value !== 'UNKNOWN')
                )
            ),
            prof?.invulnerability?.type === 'DEATH_PREVENTION' || prof?.hasDeathDelay ? 'VERIFIED' : 'PARTIALLY_VERIFIED',
            'HIGH',
            [
              ...(hasCap ? [survSrc] : []),
              ...(prof
                ? [
                    {
                      sourceId: 'ABILITY_PROFILES' as const,
                      version: 'local',
                      ref: `abilityProfilesData#${normId}.deathPrevention`,
                      method: 'PERFIL_EXISTENTE',
                    },
                  ]
                : []),
            ]
          )
        : unknownField<boolean>(`Sin evidencia de prevención de muerte para ${championId}`),
    allyRescue: hasCap
      ? makeField(Boolean(cap.defensive.hasAllyRescue), 'PARTIALLY_VERIFIED', 'MEDIUM', [survSrc])
      : unknownField<boolean>(`Sin evidencia de rescate aliado para ${championId}`),
  };

  const laneRef = `LANE_PROFILES_REGISTRY[${normId}]`;
  const macroAndTemporal = {
    profileStatus: lane?.profileStatus ?? 'UNKNOWN',
    effectiveRange: laneField(lane?.effectiveRange, `${laneRef}.effectiveRange`, `Sin rango efectivo en lane profile de ${championId}`),
    earlyPower: laneField(lane?.earlyPower, `${laneRef}.earlyPower`, `Sin earlyPower en lane profile de ${championId}`),
    midPower: laneField(lane?.midPower, `${laneRef}.midPower`, `Sin midPower en lane profile de ${championId}`),
    latePower: laneField(lane?.latePower, `${laneRef}.latePower`, `Sin latePower en lane profile de ${championId}`),
    scaling: laneField(lane?.scaling, `${laneRef}.scaling`, `Sin scaling en lane profile de ${championId}`),
    earlyPressure: laneField(lane?.earlyPressure, `${laneRef}.earlyPressure`, `Sin earlyPressure en lane profile de ${championId}`),
    waveclear: laneField(lane?.waveclear, `${laneRef}.waveclear`, `Sin waveclear en lane profile de ${championId}`),
    lanePriority: laneField(lane?.lanePriority, `${laneRef}.lanePriority`, `Sin lanePriority en lane profile de ${championId}`),
    laneSustain: laneField(lane?.laneSustain, `${laneRef}.laneSustain`, `Sin laneSustain en lane profile de ${championId}`),
    poke: laneField(lane?.poke, `${laneRef}.poke`, `Sin poke en lane profile de ${championId}`),
    allIn: laneField(lane?.allIn, `${laneRef}.allIn`, `Sin allIn en lane profile de ${championId}`),
    laneNeutralization: laneField(lane?.laneNeutralization, `${laneRef}.laneNeutralization`, `Sin laneNeutralization en lane profile de ${championId}`),
    sideLanePressure: laneField(lane?.sideLanePressure, `${laneRef}.sideLanePressure`, `Sin sideLanePressure en lane profile de ${championId}`),
    roamPressure: laneField<LaneRating>(lane?.roamPressure, `${laneRef}.roamPressure`, 'roamPressure ausente en todos los perfiles de carril: se preserva UNKNOWN explícito.'),
    resourceDependence: laneField(lane?.resourceDependence, `${laneRef}.resourceDependence`, `Sin resourceDependence en lane profile de ${championId}`),
    cooldownDependence: laneField(lane?.cooldownDependence, `${laneRef}.cooldownDependence`, `Sin cooldownDependence en lane profile de ${championId}`),
  };

  const roleSrc: EvidenceSource = {
    sourceId: 'ROLE_PROFILES',
    version: '26.23',
    ref: `CHAMPION_ROLE_PROFILES[${normId}]`,
    method: 'CURATED_ROLE_REGISTRY',
  };
  const roles = {
    primaryRole: roleProf
      ? makeField<Role>(roleProf.primaryRole, 'PARTIALLY_VERIFIED', 'HIGH', [roleSrc])
      : unknownField<Role>(`Sin rol primario curado para ${championId}`),
    plausibleRoles: roleProf
      ? makeField<Role[]>([...roleProf.plausibleRoles], 'PARTIALLY_VERIFIED', 'HIGH', [roleSrc])
      : unknownField<Role[]>(`Sin roles plausibles curados para ${championId}`),
    isFlex: roleProf
      ? makeField(roleProf.isFlex, 'PARTIALLY_VERIFIED', 'HIGH', [roleSrc])
      : unknownField<boolean>(`Sin estado flex curado para ${championId}`),
  };

  const utilSrc: EvidenceSource = {
    sourceId: 'CAPABILITY_REGISTRY',
    version: '16.19.1',
    ref: `CAPABILITY_REGISTRY[${normId}].utility`,
    method: 'REGISTRY_CAPABILITY',
  };
  const utility = {
    createsTerrain: compileBoolFromCapAndEvidence(
      'utility.createsTerrain',
      hasCap,
      cap.utility.createsTerrain,
      `CAPABILITY_REGISTRY[${normId}].utility.createsTerrain`,
      prof ? Boolean(prof.terrainCreator) : null,
      prof ? { sourceId: 'ABILITY_PROFILES', version: 'local', ref: `abilityProfilesData#${normId}.terrainCreator`, method: 'PERFIL_EXISTENTE', rawValue: Boolean(prof.terrainCreator) } : null,
      'Se contrasta creador de terreno entre CAPABILITY_REGISTRY y abilityProfilesData.',
      allConflicts
    ),
    createsBrush: prof
      ? makeField(Boolean(prof.createsBrush), 'PARTIALLY_VERIFIED', 'MEDIUM', [utilSrc])
      : unknownField<boolean>(`Sin evidencia de creación de maleza para ${championId}`),
    trueSight: hasCap
      ? makeField(cap.utility.hasTrueSight, 'PARTIALLY_VERIFIED', 'MEDIUM', [utilSrc])
      : unknownField<boolean>(`Sin evidencia de visión verdadera para ${championId}`),
    stealth: hasCap
      ? makeField(cap.utility.hasStealth, 'PARTIALLY_VERIFIED', 'MEDIUM', [utilSrc])
      : unknownField<boolean>(`Sin evidencia de sigilo para ${championId}`),
    enchanterSteroid: hasCap
      ? makeField(cap.utility.hasEnchanterSteroid, 'PARTIALLY_VERIFIED', 'MEDIUM', [utilSrc])
      : unknownField<boolean>(`Sin evidencia de esteroide de encantador para ${championId}`),
    requiresAttachedHost: hasCap
      ? makeField(Boolean(cap.utility.requiresAttachedHost), 'PARTIALLY_VERIFIED', 'MEDIUM', [utilSrc])
      : unknownField<boolean>(`Sin evidencia de anfitrión adjunto para ${championId}`),
    hasAOEInitiation: hasCap
      ? makeField(cap.offensive.hasAOEInitiation, 'PARTIALLY_VERIFIED', 'MEDIUM', [utilSrc])
      : unknownField<boolean>(`Sin evidencia de iniciación AoE para ${championId}`),
    hasMajorProjectileUlt: hasCap
      ? makeField(cap.offensive.hasMajorProjectileUlt, 'PARTIALLY_VERIFIED', 'MEDIUM', [utilSrc])
      : unknownField<boolean>(`Sin evidencia de definitiva de proyectil mayor para ${championId}`),
    hijacksEnemyUlt: prof
      ? makeField(Boolean(prof.hijacksEnemyUlt), 'VERIFIED', 'HIGH', [utilSrc])
      : unknownField<boolean>(`Sin evidencia de robo de definitiva para ${championId}`),
  };

  const core: Omit<CanonicalChampionIR, 'verificationSummary'> = {
    championId,
    normalizedId: normId,
    championName,
    title,
    tags,
    resourceType,
    attackProfile,
    abilities,
    abilityMobilitySummary,
    crowdControlSummary,
    damageProfile,
    survivability,
    macroAndTemporal,
    roles,
    utility,
    conflicts: allConflicts,
  };

  return {
    ...core,
    verificationSummary: {
      compilerVersion: COMPILER_VERSION,
      dataDragonVersion: DATA_DRAGON_VERSION,
      versionManifest: {
        dataDragonVersion: DATA_DRAGON_VERSION,
        capabilityRegistryVersion: '16.19.1',
        laneProfilesVersion: '16.19.1',
        roleProfilesVersion: '26.23',
        empiricalTargetPatch: '26.23',
        patchDriftDetected: !DATA_DRAGON_VERSION.startsWith('16.23.'),
      },
      counts: countVerificationStatuses(core),
    },
  };
}

export function getCanonicalChampionIR(championIdOrName: string): CanonicalChampionIR {
  const k = normKey(championIdOrName);
  const hit = canonicalCache.get(k);
  if (hit) {
    cacheStats.hits++;
    return hit;
  }
  cacheStats.misses++;
  cacheStats.compilations++;
  const compiled = compileCanonicalChampion(championIdOrName);
  canonicalCache.set(k, compiled);
  cacheStats.size = canonicalCache.size;
  return compiled;
}

export function compileAllCanonicalChampions(): CanonicalChampionIR[] {
  const t0 = performance.now();
  const out = OFFICIAL_173_CHAMPIONS.map(c => getCanonicalChampionIR(c.id));
  cacheStats.lastFullCompileMs = Math.round((performance.now() - t0) * 1000) / 1000;
  return out;
}

export function clearCanonicalCache(): void {
  canonicalCache.clear();
  cacheStats = {
    size: 0,
    hits: 0,
    misses: 0,
    compilations: 0,
    lastFullCompileMs: null,
  };
}

export function getCanonicalCacheStats(): CanonicalCacheStats {
  return { ...cacheStats };
}

/**
 * Clasificación mecánica intrínseca al kit de un campeón sobre si su daño verdadero
 * constituye una amenaza sostenida/estructural o de ejecución real frente a daño puntual menor
 * (p. ej. Ahri Q2, Zoe E, Amumu P). Pertenece a la capa de compilación canónica.
 */
export function isMajorTrueDamageThreat(cap: ChampionCapabilities): boolean {
  if (!cap.offensive.hasTrueDamage) return false;
  if (cap.damageProfile.primaryStyle === 'TRUE' || cap.damageProfile.primaryStyle === 'MIXED') return true;
  if (cap.offensive.hasDelayedExecute) return true;
  if (cap.utility.inflatedResistancesTank) {
    return Boolean(
      cap.damageProfile.sources.true.includes('R') ||
        (cap.offensive.hasPercentMaxHp && cap.damageProfile.primaryStyle === 'PHYSICAL')
    );
  }
  if (!cap.isMelee && !cap.offensive.isAutoAttackReliant && cap.damageProfile.primaryStyle === 'MAGIC') {
    return Boolean(cap.offensive.hasPercentMaxHp);
  }
  return true;
}
