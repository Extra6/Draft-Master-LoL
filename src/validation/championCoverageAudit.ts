import fs from 'node:fs';
import path from 'node:path';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';
import { ALL_173_ABILITY_PROFILES } from '../utils/abilityProfilesData';
import { CAPABILITY_REGISTRY, CANONICAL_ATTACK_RANGES } from '../utils/championCapabilities';
import { LANE_PROFILES_REGISTRY } from '../utils/championLaneProfiles';
import { CHAMPION_ROLE_PROFILES, ALL_ROLES, getRoleViabilityAssessment } from '../utils/championRoles';
import { getAbilityModels, DATA_DRAGON_VERSION } from '../engines/interactions/abilityModels';
import { KNOWLEDGE_SOURCES } from '../engines/knowledge/sources';
import { proRoles } from '../utils/proMeta';
import { ladderRoleShare } from '../utils/ladderMeta';
import type { AbilityKey, AbilityModel } from '../engines/interactions/types';
import type { Role } from '../types';

export type FieldStatus = 'VERIFIED' | 'PARTIALLY_VERIFIED' | 'UNKNOWN' | 'CONFLICTING';

export type EvidenceClassification =
  | 'CONFIRMED_PRESENCE'
  | 'EVIDENCE_OF_ABSENCE'
  | 'ABSENCE_OF_EVIDENCE'
  | 'CONFLICTING';

export interface AuditedField<T = unknown> {
  value: T;
  status: FieldStatus;
  evidenceClassification?: EvidenceClassification;
  sources: string[];
  evidence: string;
  discrepancies?: string[];
}

export interface AbilitySlotAuditRecord {
  slot: AbilityKey;
  abilityName: string;
  officialRef: string;
  hasOfficialText: boolean;
  hasUnresolvedTooltipPlaceholders: boolean;
  rangeBurn: string | null;
  cooldownBurn: string | null;
  ddFactsCount: number;
  ddFactProps: string[];
  modelLayer: string;
  hardCc: string[];
  appliesKnockup: boolean;
  selfDash: boolean | null;
  blinksSelf: boolean;
  untargetable: boolean;
  invulnerable: boolean;
  ccGuardMode: string | null;
  groundsTargets: boolean;
  interceptsDashes: boolean;
  healingMentionedInTooltip: boolean;
  shieldMentionedInTooltip: boolean;
  discrepancyItems: Array<{ state: string; direction: string; class: string; evidence: string }>;
  status: FieldStatus;
  notes: string[];
}

export interface ChampionCoverageAuditRecord {
  championId: string;
  championName: string;
  normalizedId: string;
  ddKey: string | null;
  completelyVerifiedWithoutGaps: boolean;
  auditCompletenessScore: number;
  fieldCounts: Record<FieldStatus, number>;
  abilitySlotCounts: Record<FieldStatus, number>;
  identityAndCorrespondence: AuditedField<{
    inOfficial173: boolean;
    hasRawDdJson: boolean;
    inDdFacts: boolean;
    inAbilityProfiles: boolean;
    inCapabilityRegistry: boolean;
    inLaneProfiles: boolean;
    inRoleProfiles: boolean;
    abilitySlotsCovered: AbilityKey[];
  }>;
  abilities: Record<AbilityKey, AbilitySlotAuditRecord>;
  rolesAndPositions: AuditedField<{
    primaryRole: Role | null;
    plausibleRoles: Role[];
    isFlex: boolean;
    viableTiers: Record<Role, string>;
    hasProRoleSample: boolean;
    hasLadderRoleShare: boolean;
  }>;
  mobilityAndGeometry: AuditedField<{
    hasDashes: boolean;
    hasBlinks: boolean;
    dashIntensity: string;
    hasLinearCharge: boolean;
    requiresAllyTarget: boolean;
    createsTerrainCap: boolean;
    createsTerrainProfile: boolean;
    createsBrush: boolean;
    ddSelfDashSlots: AbilityKey[];
    ddBlinkSlots: AbilityKey[];
    ddWallSlots: AbilityKey[];
  }>;
  appliedCC: AuditedField<{
    profileStates: string[];
    ddStatusTags: string[];
    ddTextStatus: string[];
    capKnockup: boolean;
    capSuppression: boolean;
    capSilence: boolean;
    capGrounding: boolean;
    modelHardCc: string[];
  }>;
  protectionAndDefensiveStates: AuditedField<{
    spellShield: { cap: boolean; profile: string | null; modelSlots: AbilityKey[] };
    ccImmunityOrUnstoppable: { cap: boolean; profile: string | null; modelModes: string[] };
    untargetable: { cap: boolean; profile: string | null; ddSlots: AbilityKey[] };
    invulnerable: { cap: boolean; profile: string | null; ddSlots: AbilityKey[] };
    basicAttackImmunity: { cap: boolean; profile: string | null };
    projectileWall: { cap: boolean; profile: string | null };
    deathPrevention: { cap: boolean; profile: boolean };
  }>;
  peelDisengageAndRescue: AuditedField<{
    hasDisengagePeel: boolean;
    hasAllyRescue: boolean;
    antiDashType: string | null;
    groundsZoneSlots: AbilityKey[];
    interceptsDashSlots: AbilityKey[];
    wallStunSlots: AbilityKey[];
    defensiveChannels: boolean;
  }>;
  damageProfile: AuditedField<{
    primaryStyle: string;
    dealsPhysical: boolean;
    dealsMagic: boolean;
    dealsTrue: boolean;
    capSources: { physical: string[]; magic: string[]; true: string[] };
    ddDamageSources: { physical: AbilityKey[]; magic: AbilityKey[]; true: AbilityKey[] };
    passiveUnconfirmedInDd?: string[];
    aaEvaluated?: boolean;
    hasPercentMaxHp: boolean;
    hasOnHit: boolean;
  }>;
  durabilityHealingShields: AuditedField<{
    inflatedResistancesTank: boolean;
    hasPassiveShield: boolean;
    laneSustain: string;
    ddHealingSlots: AbilityKey[];
    ddShieldSlots: AbilityKey[];
    profileShieldState: boolean;
  }>;
  waveclearPrioritySiegeSplit: AuditedField<{
    waveclear: string;
    lanePriority: string;
    poke: string;
    sideLanePressure: string;
    roamPressure: string | null;
    effectiveRange: string;
    attackRangeCap: number;
    attackRangeDd: number | null;
  }>;
  roamPressure: AuditedField<string | null>;
  effectConditionsDurationRange: AuditedField<{
    slotsWithRangeArray: AbilityKey[];
    slotsWithCooldownArray: AbilityKey[];
    slotsWithUnresolvedPlaceholders: AbilityKey[];
    hasExplicitProfileDurations: boolean;
    hasConditionalAbilities: boolean;
    communityDragonAvailable: boolean;
  }>;
  provenanceAndConfidence: AuditedField<{
    integratedSources: string[];
    unavailableSources: string[];
    unverifiedManualSlots: AbilityKey[];
    lexicalLowConfidenceFacts: number;
    discrepancyCount: number;
  }>;
  contradictions: string[];
  missingEvidenceFields: string[];
}

export interface CorpusCoverageAuditReport {
  generatedAt: string;
  ddragonVersion: string;
  totalChampions: number;
  totalAbilitySlots: number;
  completelyVerifiedChampions: string[];
  partialOrPendingChampions: string[];
  championFieldStatusTotals: Record<FieldStatus, number>;
  abilitySlotStatusTotals: Record<FieldStatus, number>;
  abilitiesWithDiscrepancies: Array<{
    championId: string;
    slot: AbilityKey;
    abilityName: string;
    status: FieldStatus;
    discrepancyClasses: string[];
    details: string[];
  }>;
  fieldsWithInsufficientEvidenceSummary: Record<string, number>;
  absenceClassificationTotals: Record<EvidenceClassification, number>;
  crossSourceContradictions: Array<{
    championId: string;
    field: string;
    detail: string;
  }>;
  errorsFixedInStage1B: Array<{
    target: string;
    category: string;
    description: string;
  }>;
  records: ChampionCoverageAuditRecord[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const SLOTS: AbilityKey[] = ['P', 'Q', 'W', 'E', 'R'];
const HARD_CC_STATES = new Set([
  'STUN', 'ROOT', 'KNOCKUP', 'DISPLACEMENT', 'SUPPRESSION', 'SILENCE',
  'CHARM', 'FEAR', 'TAUNT', 'SLEEP', 'GROUND', 'POLYMORPH', 'BLIND',
]);

export const STAGE_1B_FIXED_ERRORS: CorpusCoverageAuditReport['errorsFixedInStage1B'] = [
  {
    target: 'textFacts.ts (extractFacts)',
    category: 'EXTRACTOR_FALSE_POSITIVE',
    description: 'Excluded non-damage uses of Riot damage tags (stat gains like Attack Damage, Mana restoration, damage-taken reduction, and self-cost damage like Locke W / Nilah W / Yuumi E / Vayne R / Naafiri W).',
  },
  {
    target: 'textFacts.ts (extractFacts)',
    category: 'EXTRACTOR_RECALL',
    description: 'Expanded general linguistic self-blink/teleport rules to cover Ekko E/R, Evelynn R, Fiddlesticks R, Leblanc W, Lissandra E, Viego R, and Zed W/R while excluding Flash Frost/Flash Bomb nouns and ally-only teleports.',
  },
  {
    target: 'abilityModels.ts (fromProfile)',
    category: 'SEMANTIC_TAXONOMY',
    description: 'Separated ANTI_DASH_ZONE (mid-flight dash interception: Poppy W) from GROUNDING (blocks dash initiation in area: Cassiopeia W, Singed W) so grounding pools do not claim mid-flight dash interception.',
  },
  {
    target: 'kassadin (AP + CAP) & viktor (CAP)',
    category: 'OUTDATED_KIT_FACT',
    description: 'Removed incorrect SILENCE / hasSilence=true from Kassadin Q and Viktor R; in Data Dragon 16.24.1 both abilities interrupt channels without applying Silence.',
  },
  {
    target: 'naafiri (AP + CAP)',
    category: 'REWORK_MISMATCH',
    description: 'Updated Naafiri from pre-rework W=SLOW to 16.24.1 W=UNTARGETABLE (The Call of the Pack) and R=SLOW + physical damage (Hounds\' Pursuit).',
  },
  {
    target: 'ivern (AP + CAP)',
    category: 'KIT_OMISSION_AND_TERRAIN_ERROR',
    description: 'Set Ivern utility.createsTerrain=false (Brushmaker creates brush, not impassable terrain) and added Daisy! (R) KNOCKUP state to ability profile.',
  },
  {
    target: 'darius (CAP)',
    category: 'CAPABILITY_OMISSION',
    description: 'Set Darius crowdControl.hasKnockup=true matching Apprehend (E) Data Dragon <status>Knocking Up</status>.',
  },
  {
    target: 'camille:R, karma:R, ornn:W, quinn:E, zac:R (AP)',
    category: 'PROFILE_OMISSIONS',
    description: 'Resolved all 5 ERROR_DEL_PERFIL omissions flagged by audit_ddragon_discrepancies (DISPLACEMENT on Camille R, Ornn W Brittle, Quinn E, Zac R; conditional ROOT on Karma R).',
  },
  {
    target: 'ambessa, aurora, masteryi, pyke, shen, twistedfate, yasuo (CAP)',
    category: 'MOBILITY_OMISSION',
    description: 'Set mobility.hasBlinks=true matching official teleport/blink abilities across Data Dragon.',
  },
  {
    target: 'azir (CAP + CANONICAL_ATTACK_RANGES)',
    category: 'OUTDATED_STAT',
    description: 'Updated Azir base attackRange from 525 to 550 matching Data Dragon 16.24.1.',
  },
  {
    target: 'gwen, karma, shyvana, zaahen (CAP)',
    category: 'DAMAGE_PROFILE_OMISSION',
    description: 'Aligned Gwen Q magic, Karma R magic, Shyvana Q Dragon Form true damage, and Zaahen E %HP magic damage with Data Dragon 16.24.1.',
  },
  {
    target: 'build_ddragon_knowledge.ts (Janna:W range sentinel)',
    category: 'CORRUPT_NUMERIC_SENTINEL',
    description: 'Detected Janna W Zephyr raw range=[4294967295,...] (uint32 overflow sentinel in Data Dragon 16.24.1) via B2 property check; suppressed invalid numeric range array and flagged rangeSentinelInvalid instead of propagating corrupt range telemetry.',
  },
  {
    target: 'renata (CAP)',
    category: 'ALLY_RESCUE_OMISSION',
    description: 'Detected missing defensive.hasDeathPrevention=true and defensive.hasAllyRescue=true on Renata Glasc via B6 property invariant (already flagged hasDeathDelay=true in AP and CURATED renata:W Bailout).',
  },
  {
    target: 'compositionValueEngine.ts (evaluateCompositionValue) & deriver.ts (scanBoardInteractions)',
    category: 'ORDER_DEPENDENCE_BUG',
    description: 'Detected via C2 metamorphic testing that evaluateCompositionValue and scanBoardInteractions depended on input array order (changing compositionValue e.g. 33 vs 34 / 41 vs 39 and tie-break pair ordering on identical 5v5 rosters with permuted slot arrays); canonicalized participant/champion ordering before evaluation.',
  },
];

export function runChampionCoverageAudit(repoRoot = process.cwd()): CorpusCoverageAuditReport {
  const ddFactsRaw = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/data/ddragonAbilityFacts.json'), 'utf8')) as {
    version: string;
    champions: Record<string, {
      id: string;
      key: string;
      name: string;
      abilities: Array<{
        slot: AbilityKey;
        name: string;
        ref: string;
        description: string;
        selfCast?: boolean;
        facts: Array<{ prop: string; value: string; method: string; confidence: string; evidence: string; condition?: string }>;
      }>;
    }>;
  };
  const ddDiscRaw = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/data/ddragonDiscrepancies.json'), 'utf8')) as {
    items: Array<{ champion: string; slot: AbilityKey; state: string; direction: string; class: string; evidence: string }>;
  };

  const ddFactsByNorm = new Map(Object.entries(ddFactsRaw.champions).map(([k, v]) => [norm(k), v]));
  const discByChampSlot = new Map<string, Array<{ state: string; direction: string; class: string; evidence: string }>>();
  for (const item of ddDiscRaw.items) {
    const k = `${norm(item.champion)}:${item.slot}`;
    const arr = discByChampSlot.get(k) ?? [];
    arr.push({ state: item.state, direction: item.direction, class: item.class, evidence: item.evidence });
    discByChampSlot.set(k, arr);
  }

  const rawDdFiles = new Map<string, string>();
  const ddDir = path.join(repoRoot, 'public/data/en_US/champion');
  if (fs.existsSync(ddDir)) {
    for (const f of fs.readdirSync(ddDir)) {
      if (f.endsWith('.json')) {
        rawDdFiles.set(norm(f.replace(/\.json$/i, '')), path.join(ddDir, f));
      }
    }
  }

  const records: ChampionCoverageAuditRecord[] = [];
  const completelyVerifiedChampions: string[] = [];
  const partialOrPendingChampions: string[] = [];
  const championFieldStatusTotals: Record<FieldStatus, number> = {
    VERIFIED: 0, PARTIALLY_VERIFIED: 0, UNKNOWN: 0, CONFLICTING: 0,
  };
  const abilitySlotStatusTotals: Record<FieldStatus, number> = {
    VERIFIED: 0, PARTIALLY_VERIFIED: 0, UNKNOWN: 0, CONFLICTING: 0,
  };
  const abilitiesWithDiscrepancies: CorpusCoverageAuditReport['abilitiesWithDiscrepancies'] = [];
  const fieldsWithInsufficientEvidenceSummary: Record<string, number> = {};
  const absenceClassificationTotals: Record<EvidenceClassification, number> = {
    CONFIRMED_PRESENCE: 0,
    EVIDENCE_OF_ABSENCE: 0,
    ABSENCE_OF_EVIDENCE: 0,
    CONFLICTING: 0,
  };
  const crossSourceContradictions: CorpusCoverageAuditReport['crossSourceContradictions'] = [];

  const bumpInsufficient = (key: string) => {
    fieldsWithInsufficientEvidenceSummary[key] = (fieldsWithInsufficientEvidenceSummary[key] ?? 0) + 1;
  };

  for (const champ of OFFICIAL_173_CHAMPIONS) {
    const nId = norm(champ.id);
    const ddChamp = ddFactsByNorm.get(nId);
    const rawPath = rawDdFiles.get(nId);
    let rawJson: any = null;
    if (rawPath) {
      const parsed = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
      rawJson = Object.values(parsed.data ?? {})[0] ?? null;
    }

    const ap = ALL_173_ABILITY_PROFILES[nId];
    const cap = CAPABILITY_REGISTRY[nId];
    const lane = LANE_PROFILES_REGISTRY[nId];
    const roleProf = CHAMPION_ROLE_PROFILES[nId];
    const models = getAbilityModels(champ.id);
    const modelsBySlot = new Map<AbilityKey, AbilityModel>(models.map(m => [m.key, m]));

    const contradictions: string[] = [];
    const missingEvidenceFields: string[] = [];

    // 1. Identity & Correspondence
    const slotsCovered = SLOTS.filter(s => ddChamp?.abilities.some(a => a.slot === s) && (s === 'P' || modelsBySlot.has(s)));
    const allRegistriesPresent = Boolean(ddChamp && rawJson && ap && cap && lane && roleProf);
    const identityField: AuditedField<ChampionCoverageAuditRecord['identityAndCorrespondence']['value']> = {
      value: {
        inOfficial173: true,
        hasRawDdJson: Boolean(rawJson),
        inDdFacts: Boolean(ddChamp),
        inAbilityProfiles: Boolean(ap),
        inCapabilityRegistry: Boolean(cap),
        inLaneProfiles: Boolean(lane),
        inRoleProfiles: Boolean(roleProf),
        abilitySlotsCovered: slotsCovered,
      },
      status: allRegistriesPresent && slotsCovered.length === 5 ? 'VERIFIED' : allRegistriesPresent ? 'PARTIALLY_VERIFIED' : 'CONFLICTING',
      sources: ['OFFICIAL_173_CHAMPIONS', 'DATA_DRAGON_JSON', 'DDRAGON_FACTS', 'ABILITY_PROFILES', 'CAPABILITY_REGISTRY', 'LANE_PROFILES', 'ROLE_PROFILES'],
      evidence: `DD key=${ddChamp?.key ?? 'missing'}, slots=${slotsCovered.join(',')}`,
    };
    if (identityField.status !== 'VERIFIED') {
      contradictions.push(`Correspondencia incompleta de registros/slots (${slotsCovered.length}/5 slots)`);
    }

    // 2. Per-ability P/Q/W/E/R audit
    const abilityRecords = {} as Record<AbilityKey, AbilitySlotAuditRecord>;
    const abilitySlotCounts: Record<FieldStatus, number> = { VERIFIED: 0, PARTIALLY_VERIFIED: 0, UNKNOWN: 0, CONFLICTING: 0 };

    const ddHealingSlots: AbilityKey[] = [];
    const ddShieldSlots: AbilityKey[] = [];
    const ddDamageSlots: { physical: AbilityKey[]; magic: AbilityKey[]; true: AbilityKey[] } = { physical: [], magic: [], true: [] };
    const ddSelfDashSlots: AbilityKey[] = [];
    const ddBlinkSlots: AbilityKey[] = [];
    const ddWallSlots: AbilityKey[] = [];
    const slotsWithRangeArray: AbilityKey[] = [];
    const slotsWithCooldownArray: AbilityKey[] = [];
    const slotsWithPlaceholders: AbilityKey[] = [];
    const unverifiedManualSlots: AbilityKey[] = [];

    for (const slot of SLOTS) {
      const ddAb = ddChamp?.abilities.find(a => a.slot === slot);
      const model = modelsBySlot.get(slot);
      const rawSpell = slot === 'P' ? rawJson?.passive : rawJson?.spells?.[['Q', 'W', 'E', 'R'].indexOf(slot)];
      const rawTooltip: string = String(rawSpell?.tooltip ?? '');
      const rawDesc: string = String(rawSpell?.description ?? '');
      const hasPlaceholders = /\{\{[^}]+\}\}/.test(rawTooltip);
      if (hasPlaceholders) slotsWithPlaceholders.push(slot);

      const rangeBurn = slot === 'P' ? null : (rawSpell?.rangeBurn ? String(rawSpell.rangeBurn) : null);
      const hasInvalidRangeSentinel = Boolean((ddAb as { rangeSentinelInvalid?: boolean } | undefined)?.rangeSentinelInvalid);
      const cooldownBurn = slot === 'P' ? null : (rawSpell?.cooldownBurn ? String(rawSpell.cooldownBurn) : null);
      if (rangeBurn && !hasInvalidRangeSentinel) slotsWithRangeArray.push(slot);
      if (cooldownBurn) slotsWithCooldownArray.push(slot);

      const healingMentioned = /<healing>/i.test(rawTooltip) || /\bheals?\b|\brestores?\b[^.]*\bhealth\b/i.test(rawDesc);
      const shieldMentioned = /<shield>/i.test(rawTooltip) || /\bshields?\b/i.test(rawDesc);
      if (healingMentioned) ddHealingSlots.push(slot);
      if (shieldMentioned) ddShieldSlots.push(slot);

      const ddFacts = ddAb?.facts ?? [];
      for (const f of ddFacts) {
        if (f.prop === 'DAMAGE') {
          if (f.value === 'PHYSICAL' && !ddDamageSlots.physical.includes(slot)) ddDamageSlots.physical.push(slot);
          if (f.value === 'MAGIC' && !ddDamageSlots.magic.includes(slot)) ddDamageSlots.magic.push(slot);
          if (f.value === 'TRUE' && !ddDamageSlots.true.includes(slot)) ddDamageSlots.true.push(slot);
        }
        if (f.prop === 'DASHES_SELF' && !ddSelfDashSlots.includes(slot)) ddSelfDashSlots.push(slot);
        if (f.prop === 'BLINKS_SELF' && !ddBlinkSlots.includes(slot)) ddBlinkSlots.push(slot);
        if (f.prop === 'CREATES_WALL' && !ddWallSlots.includes(slot)) ddWallSlots.includes(slot) || ddWallSlots.push(slot);
      }

      const discList = discByChampSlot.get(`${nId}:${slot}`) ?? [];
      const hasManualUnverified = Boolean(model?.facts.some(f => f.source === 'ENRIQUECIMIENTO_MANUAL' && f.validation === 'NO_VERIFICADO'));
      if (hasManualUnverified) unverifiedManualSlots.push(slot);

      const hasSeriousConflict = discList.some(d => d.class === 'REQUIERE_VERIFICACION' || d.class === 'ERROR_DEL_PERFIL' || d.class === 'DATO_DESACTUALIZADO');
      const hasTwoSourceConfirmed = Boolean(model?.facts.some(f => f.validation === 'CONFIRMADO_POR_DOS_FUENTES'));
      const hasOnlyLowConf = ddFacts.length > 0 && ddFacts.every(f => f.confidence === 'BAJA');

      let slotStatus: FieldStatus;
      const notes: string[] = [];
      if (!ddAb || !rawSpell) {
        slotStatus = 'UNKNOWN';
        notes.push('Falta texto oficial de Data Dragon para el slot.');
      } else if (hasSeriousConflict) {
        slotStatus = 'CONFLICTING';
        notes.push(`Discrepancia no resuelta: ${discList.map(d => `${d.state}:${d.class}`).join(', ')}`);
      } else if (slot === 'P' && !model && ddFacts.length === 0) {
        slotStatus = 'UNKNOWN';
        notes.push('Pasiva sin hechos mecánicos estructurados ni cooldown/rango en Data Dragon.');
      } else if (hasTwoSourceConfirmed && !hasManualUnverified && !hasPlaceholders && !hasInvalidRangeSentinel && discList.length === 0) {
        slotStatus = 'VERIFIED';
      } else if (hasPlaceholders || hasManualUnverified || hasOnlyLowConf || hasInvalidRangeSentinel || discList.length > 0 || slot === 'P') {
        slotStatus = 'PARTIALLY_VERIFIED';
        if (hasPlaceholders) notes.push('Tooltip oficial contiene variables {{...}} sin evaluar numéricamente.');
        if (hasInvalidRangeSentinel) notes.push(`Rango numérico en Data Dragon es sentinel inválido (${rangeBurn}); suprimido en ddragonAbilityFacts.`);
        if (hasManualUnverified) notes.push('Incluye geometría/anotación manual NO_VERIFICADO.');
        if (discList.length > 0) notes.push(`Discrepancias documentadas (${discList.map(d => d.class).join(', ')}).`);
      } else if (ddFacts.length > 0 || (rangeBurn && !hasInvalidRangeSentinel) || cooldownBurn) {
        slotStatus = 'VERIFIED';
      } else {
        slotStatus = 'UNKNOWN';
        notes.push('Sin hechos mecánicos ni valores numéricos estructurados.');
      }

      abilitySlotCounts[slotStatus]++;
      abilitySlotStatusTotals[slotStatus]++;

      if (discList.length > 0) {
        abilitiesWithDiscrepancies.push({
          championId: champ.id,
          slot,
          abilityName: ddAb?.name ?? rawSpell?.name ?? slot,
          status: slotStatus,
          discrepancyClasses: [...new Set(discList.map(d => d.class))],
          details: discList.map(d => `${d.state} (${d.direction}): ${d.evidence}`),
        });
      }

      abilityRecords[slot] = {
        slot,
        abilityName: ddAb?.name ?? rawSpell?.name ?? slot,
        officialRef: ddAb?.ref ?? '',
        hasOfficialText: Boolean(rawSpell),
        hasUnresolvedTooltipPlaceholders: hasPlaceholders,
        rangeBurn,
        cooldownBurn,
        ddFactsCount: ddFacts.length,
        ddFactProps: [...new Set(ddFacts.map(f => `${f.prop}:${f.value}`))],
        modelLayer: model?.layer ?? 'NONE',
        hardCc: model?.hardCc ?? [],
        appliesKnockup: Boolean(model?.appliesKnockup),
        selfDash: model?.selfDash ?? null,
        blinksSelf: ddFacts.some(f => f.prop === 'BLINKS_SELF'),
        untargetable: Boolean(model?.untargetable),
        invulnerable: Boolean(model?.invulnerable),
        ccGuardMode: model?.ccGuard?.mode ?? null,
        groundsTargets: Boolean(model?.zone?.groundsTargets),
        interceptsDashes: Boolean(model?.zone?.interceptsDashes),
        healingMentionedInTooltip: healingMentioned,
        shieldMentionedInTooltip: shieldMentioned,
        discrepancyItems: discList,
        status: slotStatus,
        notes,
      };
    }

    // 3. Roles & Positions
    const viableTiers = {} as Record<Role, string>;
    for (const r of ALL_ROLES) viableTiers[r] = getRoleViabilityAssessment(champ.id, r).tier;
    const hasProSample = Boolean(proRoles(champ.id) && Object.keys(proRoles(champ.id)!).length > 0);
    const hasLadderSample = ALL_ROLES.some(r => {
      const s = ladderRoleShare(champ.id, r) as number | { share?: number } | null | undefined;
      return (typeof s === 'number' ? s : (s?.share ?? 0)) > 0;
    });
    const rolesStatus: FieldStatus = !roleProf
      ? 'UNKNOWN'
      : (hasProSample || hasLadderSample) ? 'VERIFIED' : 'PARTIALLY_VERIFIED';
    if (rolesStatus !== 'VERIFIED') missingEvidenceFields.push('rolesAndPositions');
    const rolesField: AuditedField<ChampionCoverageAuditRecord['rolesAndPositions']['value']> = {
      value: {
        primaryRole: roleProf?.primaryRole ?? null,
        plausibleRoles: roleProf?.plausibleRoles ?? [],
        isFlex: Boolean(roleProf?.isFlex),
        viableTiers,
        hasProRoleSample: hasProSample,
        hasLadderRoleShare: hasLadderSample,
      },
      status: rolesStatus,
      sources: ['CHAMPION_ROLE_PROFILES', ...(hasProSample ? ['PRO_META'] : []), ...(hasLadderSample ? ['LADDER_META'] : [])],
      evidence: roleProf ? `primary=${roleProf.primaryRole}, plausible=[${roleProf.plausibleRoles.join(',')}]` : 'Sin perfil de rol',
    };

    // 4. Mobility & Geometry
    const capBlinks = Boolean(cap?.mobility.hasBlinks);
    const ddHasBlink = ddBlinkSlots.length > 0;
    const capDashes = Boolean(cap?.mobility.hasDashes);
    const capLinearCharge = Boolean(cap?.mobility.hasLinearCharge);
    const ddHasDash = ddSelfDashSlots.length > 0;
    const modelHasDash = models.some(m => m.selfDash === true);
    const capTerrain = Boolean(cap?.utility.createsTerrain);
    const apTerrain = Boolean(ap?.terrainCreator);
    const mobilityConflicts: string[] = [];
    if (capTerrain !== apTerrain) mobilityConflicts.push(`createsTerrain cap=${capTerrain} vs abilityProfile=${apTerrain}`);
    if (capBlinks !== ddHasBlink) mobilityConflicts.push(`hasBlinks cap=${capBlinks} vs ddBlinkSlots=[${ddBlinkSlots.join(',')}]`);
    if (!capDashes && ddHasDash && !capLinearCharge) {
      mobilityConflicts.push(`hasDashes cap=false (and hasLinearCharge=false) vs ddSelfDashSlots=[${ddSelfDashSlots.join(',')}]`);
    }
    if (capDashes && !ddHasDash && !modelHasDash) {
      mobilityConflicts.push(`hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false`);
    }
    const dashNeedsDdConfirmation = (capDashes && !ddHasDash && modelHasDash) || (!capDashes && capLinearCharge && ddHasDash);
    if (dashNeedsDdConfirmation) {
      missingEvidenceFields.push('mobilityAndGeometry.ddDashConfirmation');
    }
    const hasAnyMobility = Boolean(capDashes || capBlinks || capLinearCharge || capTerrain || ddHasDash || ddHasBlink || apTerrain);
    const mobilityStatus: FieldStatus = mobilityConflicts.length > 0
      ? 'CONFLICTING'
      : (!cap || !ap || !ddChamp || slotsCovered.length < 5)
        ? 'UNKNOWN'
        : (!dashNeedsDdConfirmation && capDashes === ddHasDash && capBlinks === ddHasBlink && capTerrain === apTerrain)
          ? 'VERIFIED'
          : 'PARTIALLY_VERIFIED';
    const mobilityEvidenceClass: EvidenceClassification = mobilityConflicts.length > 0
      ? 'CONFLICTING'
      : mobilityStatus === 'UNKNOWN'
        ? 'ABSENCE_OF_EVIDENCE'
        : hasAnyMobility ? 'CONFIRMED_PRESENCE' : 'EVIDENCE_OF_ABSENCE';
    if (mobilityConflicts.length > 0) {
      for (const c of mobilityConflicts) {
        contradictions.push(`mobilityAndGeometry: ${c}`);
        crossSourceContradictions.push({ championId: champ.id, field: 'mobilityAndGeometry', detail: c });
      }
    }
    const mobilityField: AuditedField<ChampionCoverageAuditRecord['mobilityAndGeometry']['value']> = {
      value: {
        hasDashes: capDashes,
        hasBlinks: capBlinks,
        dashIntensity: cap?.mobility.dashIntensity ?? 'NONE',
        hasLinearCharge: capLinearCharge,
        requiresAllyTarget: Boolean(cap?.mobility.requiresAllyTarget),
        createsTerrainCap: capTerrain,
        createsTerrainProfile: apTerrain,
        createsBrush: Boolean(ap?.createsBrush),
        ddSelfDashSlots,
        ddBlinkSlots,
        ddWallSlots,
      },
      status: mobilityStatus,
      evidenceClassification: mobilityEvidenceClass,
      sources: ['CAPABILITY_REGISTRY', 'ABILITY_PROFILES', 'DDRAGON_FACTS', 'ABILITY_MODELS'],
      evidence: `dashes=${capDashes}(dd:${ddSelfDashSlots.join(',') || '-'},model:${modelHasDash}), blinks=${capBlinks}(dd:${ddBlinkSlots.join(',') || '-'}), terrain=${capTerrain}`,
      discrepancies: mobilityConflicts.length ? mobilityConflicts : undefined,
    };

    // 5. Applied CC
    const apStates = [...new Set((ap?.appliesStates ?? []).map(s => String(s.state)))];
    const ddStatusTags = [...new Set((ddChamp?.abilities ?? []).flatMap(a => a.facts.filter(f => f.prop === 'STATUS' && !f.condition).map(f => f.value)))];
    const ddTextStatus = [...new Set((ddChamp?.abilities ?? []).flatMap(a => a.facts.filter(f => f.prop === 'STATUS_TEXT').map(f => f.value)))];
    const modelHardCc = [...new Set(models.flatMap(m => m.hardCc))];
    const champDiscs = SLOTS.flatMap(s => (discByChampSlot.get(`${nId}:${s}`) ?? []).map(d => `${s}:${d.state}:${d.class}`));
    const ccConflicts: string[] = [];
    if (Boolean(cap?.crowdControl.hasSilence) !== (apStates.includes('SILENCE') || ddStatusTags.includes('SILENCE'))) {
      ccConflicts.push(`hasSilence cap=${cap?.crowdControl.hasSilence} vs ap/dd`);
    }
    if (Boolean(cap?.crowdControl.hasSuppression) !== (apStates.includes('SUPPRESSION') || ddStatusTags.includes('SUPPRESSION'))) {
      ccConflicts.push(`hasSuppression cap=${cap?.crowdControl.hasSuppression} vs ap/dd=${apStates.includes('SUPPRESSION') || ddStatusTags.includes('SUPPRESSION')}`);
    }
    if (Boolean(cap?.crowdControl.hasKnockup) !== (apStates.includes('KNOCKUP') || ddStatusTags.includes('KNOCKUP'))) {
      ccConflicts.push(`hasKnockup cap=${cap?.crowdControl.hasKnockup} vs ap/dd`);
    }
    if (champDiscs.some(d => d.includes('REQUIERE_VERIFICACION') || d.includes('ERROR_DEL_PERFIL'))) {
      ccConflicts.push(`discrepancias DD: ${champDiscs.filter(d => d.includes('REQUIERE_VERIFICACION') || d.includes('ERROR_DEL_PERFIL')).join(', ')}`);
    }
    const apHardCcStates = apStates.filter(s => HARD_CC_STATES.has(s));
    const hasAnyCcEvidence = apStates.length > 0 || ddStatusTags.length > 0 || ddTextStatus.length > 0 || modelHardCc.length > 0;
    const ccDataMissing = !ddChamp || !ap || !cap || slotsCovered.length < 5;
    const ccStatus: FieldStatus = ccConflicts.length > 0
      ? 'CONFLICTING'
      : ccDataMissing
        ? 'UNKNOWN'
        : !hasAnyCcEvidence
          ? 'VERIFIED'
          : (ddStatusTags.every(t => apStates.includes(t)) &&
             apHardCcStates.every(s => ddStatusTags.includes(s)) &&
             ddTextStatus.every(t => apStates.includes(t)))
            ? 'VERIFIED'
            : 'PARTIALLY_VERIFIED';
    const ccEvidenceClass: EvidenceClassification = ccConflicts.length > 0
      ? 'CONFLICTING'
      : ccDataMissing
        ? 'ABSENCE_OF_EVIDENCE'
        : hasAnyCcEvidence ? 'CONFIRMED_PRESENCE' : 'EVIDENCE_OF_ABSENCE';
    if (ccStatus !== 'VERIFIED') missingEvidenceFields.push('appliedCC');
    for (const c of ccConflicts) {
      contradictions.push(`appliedCC: ${c}`);
      crossSourceContradictions.push({ championId: champ.id, field: 'appliedCC', detail: c });
    }
    const ccField: AuditedField<ChampionCoverageAuditRecord['appliedCC']['value']> = {
      value: {
        profileStates: apStates,
        ddStatusTags,
        ddTextStatus,
        capKnockup: Boolean(cap?.crowdControl.hasKnockup),
        capSuppression: Boolean(cap?.crowdControl.hasSuppression),
        capSilence: Boolean(cap?.crowdControl.hasSilence),
        capGrounding: Boolean(cap?.crowdControl.hasGrounding),
        modelHardCc,
      },
      status: ccStatus,
      evidenceClassification: ccEvidenceClass,
      sources: ['ABILITY_PROFILES', 'DDRAGON_FACTS', 'CAPABILITY_REGISTRY', 'ABILITY_MODELS'],
      evidence: `AP=[${apStates.join(',')}], DD=[${ddStatusTags.join(',')}], DD_TEXT=[${ddTextStatus.join(',')}], class=${ccEvidenceClass}`,
      discrepancies: ccConflicts.length ? ccConflicts : undefined,
    };

    // 6. Protection & Defensive States
    const ddUntargSlots = SLOTS.filter(s => ddChamp?.abilities.find(a => a.slot === s)?.facts.some(f => f.prop === 'UNTARGETABLE'));
    const ddInvulnSlots = SLOTS.filter(s => ddChamp?.abilities.find(a => a.slot === s)?.facts.some(f => f.prop === 'INVULNERABLE'));
    const modelSpellShieldSlots = models.filter(m => m.ccGuard?.mode === 'SPELL_SHIELD').map(m => m.key);
    const modelCcGuardModes = [...new Set(models.filter(m => m.ccGuard).map(m => m.ccGuard!.mode))];
    const defConflicts: string[] = [];
    const capUntarg = Boolean(cap?.defensive.hasUntargetability);
    const apUntarg = ap?.invulnerability?.type === 'UNTARGETABLE';
    if (capUntarg !== Boolean(apUntarg || ddUntargSlots.length > 0)) {
      defConflicts.push(`hasUntargetability cap=${capUntarg} vs ap=${Boolean(apUntarg)} dd=[${ddUntargSlots.join(',')}]`);
    }
    const capInvuln = Boolean(cap?.defensive.hasInvulnerability);
    const apInvuln = ap?.invulnerability?.type === 'INVULNERABLE' || ap?.invulnerability?.type === 'DAMAGE_IMMUNITY';
    if (capInvuln !== Boolean(apInvuln || ddInvulnSlots.length > 0)) {
      defConflicts.push(`hasInvulnerability cap=${capInvuln} vs ap=${Boolean(apInvuln)} dd=[${ddInvulnSlots.join(',')}]`);
    }
    if (Boolean(cap?.defensive.hasSpellShield) !== Boolean(ap?.spellShield || modelSpellShieldSlots.length > 0)) {
      defConflicts.push(`hasSpellShield cap=${cap?.defensive.hasSpellShield} vs ap/model`);
    }
    for (const c of defConflicts) {
      contradictions.push(`protectionAndDefensiveStates: ${c}`);
      crossSourceContradictions.push({ championId: champ.id, field: 'protectionAndDefensiveStates', detail: c });
    }
    const hasAnyDef = Boolean(
      capUntarg || capInvuln || cap?.defensive.hasSpellShield || cap?.defensive.hasCCImmunity ||
      cap?.defensive.hasBasicAttackImmunity || cap?.defensive.hasProjectileWall || cap?.defensive.hasDeathPrevention ||
      ap?.invulnerability || ap?.spellShield || ap?.ccImmunity || ap?.antiAttack || ap?.projectileWall || ap?.hasDeathDelay
    );
    const defMissingInputs = !ddChamp || !ap || !cap || slotsCovered.length < 5;
    const hasTwoSourceDefProof = Boolean(
      ddUntargSlots.length > 0 ||
      ddInvulnSlots.length > 0 ||
      models.some(m =>
        m.facts.some(
          f => f.validation === 'CONFIRMADO_POR_DOS_FUENTES' &&
               ['SPELL_SHIELD', 'UNSTOPPABLE', 'CLEANSES', 'UNTARGETABLE', 'INVULNERABLE'].includes(f.prop)
        )
      )
    );
    const defVerifiedPresent = Boolean(
      hasAnyDef &&
      hasTwoSourceDefProof &&
      !ap?.antiAttack &&
      !ap?.projectileWall &&
      !ap?.hasDeathDelay &&
      !cap?.defensive.hasBasicAttackImmunity &&
      !cap?.defensive.hasProjectileWall &&
      !cap?.defensive.hasDeathPrevention
    );
    const defStatus: FieldStatus = defConflicts.length > 0
      ? 'CONFLICTING'
      : defMissingInputs
        ? 'UNKNOWN'
        : !hasAnyDef
          ? 'VERIFIED'
          : defVerifiedPresent
            ? 'VERIFIED'
            : 'PARTIALLY_VERIFIED';
    const defEvidenceClass: EvidenceClassification = defConflicts.length > 0
      ? 'CONFLICTING'
      : defMissingInputs
        ? 'ABSENCE_OF_EVIDENCE'
        : hasAnyDef ? 'CONFIRMED_PRESENCE' : 'EVIDENCE_OF_ABSENCE';
    if (defStatus !== 'VERIFIED') missingEvidenceFields.push('protectionAndDefensiveStates');
    const defField: AuditedField<ChampionCoverageAuditRecord['protectionAndDefensiveStates']['value']> = {
      value: {
        spellShield: { cap: Boolean(cap?.defensive.hasSpellShield), profile: ap?.spellShield?.shieldType ?? null, modelSlots: modelSpellShieldSlots },
        ccImmunityOrUnstoppable: { cap: Boolean(cap?.defensive.hasCCImmunity), profile: ap?.ccImmunity?.type ?? null, modelModes: modelCcGuardModes },
        untargetable: { cap: capUntarg, profile: apUntarg ? ap.invulnerability!.abilityKey : null, ddSlots: ddUntargSlots },
        invulnerable: { cap: capInvuln, profile: apInvuln ? ap!.invulnerability!.abilityKey : null, ddSlots: ddInvulnSlots },
        basicAttackImmunity: { cap: Boolean(cap?.defensive.hasBasicAttackImmunity), profile: ap?.antiAttack?.type ?? null },
        projectileWall: { cap: Boolean(cap?.defensive.hasProjectileWall), profile: ap?.projectileWall?.type ?? null },
        deathPrevention: { cap: Boolean(cap?.defensive.hasDeathPrevention), profile: Boolean(ap?.hasDeathDelay) },
      },
      status: defStatus,
      evidenceClassification: defEvidenceClass,
      sources: ['CAPABILITY_REGISTRY', 'ABILITY_PROFILES', 'DDRAGON_FACTS', 'ABILITY_MODELS'],
      evidence: `ccGuard=[${modelCcGuardModes.join(',')}], untarg=${capUntarg}, invuln=${capInvuln}, class=${defEvidenceClass}`,
      discrepancies: defConflicts.length ? defConflicts : undefined,
    };

    // 7. Peel, Disengage & Ally Rescue
    const groundsZoneSlots = models.filter(m => m.zone?.groundsTargets).map(m => m.key);
    const interceptsDashSlots = models.filter(m => m.zone?.interceptsDashes).map(m => m.key);
    const wallStunSlots = models.filter(m => m.displacement?.wallStun).map(m => m.key);
    const hasPeelMechanic = Boolean(
      cap?.crowdControl.hasDisengagePeel || cap?.defensive.hasAllyRescue ||
      ap?.antiDash || groundsZoneSlots.length || interceptsDashSlots.length ||
      ap?.channeledSpell?.isDefensiveChannel || ap?.hasDeathDelay
    );
    const peelConflict = Boolean(ap?.antiDash?.type === 'ANTI_DASH_ZONE') !== Boolean(cap?.crowdControl.createsAntiDashZone);
    if (peelConflict) {
      const detail = `createsAntiDashZone cap=${cap?.crowdControl.createsAntiDashZone} vs antiDash.type=${ap?.antiDash?.type}`;
      contradictions.push(`peelDisengageAndRescue: ${detail}`);
      crossSourceContradictions.push({ championId: champ.id, field: 'peelDisengageAndRescue', detail });
    }
    const peelMissingInputs = !cap || !ap;
    const peelStatus: FieldStatus = peelConflict
      ? 'CONFLICTING'
      : peelMissingInputs
        ? 'UNKNOWN'
        : hasPeelMechanic ? (unverifiedManualSlots.length > 0 ? 'PARTIALLY_VERIFIED' : 'VERIFIED') : 'VERIFIED';
    const peelEvidenceClass: EvidenceClassification = peelConflict
      ? 'CONFLICTING'
      : peelMissingInputs
        ? 'ABSENCE_OF_EVIDENCE'
        : hasPeelMechanic ? 'CONFIRMED_PRESENCE' : 'EVIDENCE_OF_ABSENCE';
    const peelField: AuditedField<ChampionCoverageAuditRecord['peelDisengageAndRescue']['value']> = {
      value: {
        hasDisengagePeel: Boolean(cap?.crowdControl.hasDisengagePeel),
        hasAllyRescue: Boolean(cap?.defensive.hasAllyRescue),
        antiDashType: ap?.antiDash?.type ?? null,
        groundsZoneSlots,
        interceptsDashSlots,
        wallStunSlots,
        defensiveChannels: Boolean(ap?.channeledSpell?.isDefensiveChannel),
      },
      status: peelStatus,
      evidenceClassification: peelEvidenceClass,
      sources: ['CAPABILITY_REGISTRY', 'ABILITY_PROFILES', 'ABILITY_MODELS'],
      evidence: `disengage=${Boolean(cap?.crowdControl.hasDisengagePeel)}, allyRescue=${Boolean(cap?.defensive.hasAllyRescue)}, antiDash=${ap?.antiDash?.type ?? 'none'}, class=${peelEvidenceClass}`,
    };

    // 8. Damage Profile (Q/W/E/R estrictos + auditoría explícita de Pasiva P y Autoataques AA)
    const capSrc = cap?.damageProfile.sources ?? { physical: [], magic: [], true: [] };
    const dmgDiffs: string[] = [];
    const passiveUnconfirmedInDd: string[] = [];
    const aaEvaluated = Boolean(
      capSrc.physical.includes('AA') || capSrc.magic.includes('AA') || capSrc.true.includes('AA') ||
      cap?.damageProfile.dealsPhysical
    );
    for (const kind of ['physical', 'magic', 'true'] as const) {
      const capActive = new Set(capSrc[kind].filter(s => s === 'Q' || s === 'W' || s === 'E' || s === 'R'));
      const ddActive = new Set(ddDamageSlots[kind].filter(s => s === 'Q' || s === 'W' || s === 'E' || s === 'R'));
      const missCap = [...ddActive].filter(s => !capActive.has(s));
      const missDd = [...capActive].filter(s => !ddActive.has(s));
      if (missCap.length || missDd.length) {
        dmgDiffs.push(`${kind}: cap=[${[...capActive]}] vs dd=[${[...ddActive]}]`);
      }
      const capHasP = capSrc[kind].includes('P');
      const ddHasP = ddDamageSlots[kind].includes('P');
      if (ddHasP && !capHasP) {
        dmgDiffs.push(`${kind}: P presente en DD pero ausente en cap.damageProfile.sources`);
      } else if (capHasP && !ddHasP) {
        passiveUnconfirmedInDd.push(`${kind}:P`);
      }
    }
    if (passiveUnconfirmedInDd.length > 0) {
      missingEvidenceFields.push('damageProfile.passiveDDTags');
    }
    const dmgStatus: FieldStatus = !cap || !ddChamp
      ? 'UNKNOWN'
      : dmgDiffs.length > 0
        ? 'CONFLICTING'
        : passiveUnconfirmedInDd.length > 0 ? 'PARTIALLY_VERIFIED' : 'VERIFIED';
    const dmgEvidenceClass: EvidenceClassification = dmgDiffs.length > 0
      ? 'CONFLICTING'
      : (!cap || !ddChamp) ? 'ABSENCE_OF_EVIDENCE' : 'CONFIRMED_PRESENCE';
    for (const d of dmgDiffs) {
      contradictions.push(`damageProfile: ${d}`);
      crossSourceContradictions.push({ championId: champ.id, field: 'damageProfile', detail: d });
    }
    const dmgField: AuditedField<ChampionCoverageAuditRecord['damageProfile']['value']> = {
      value: {
        primaryStyle: cap?.damageProfile.primaryStyle ?? 'UNKNOWN',
        dealsPhysical: Boolean(cap?.damageProfile.dealsPhysical),
        dealsMagic: Boolean(cap?.damageProfile.dealsMagic),
        dealsTrue: Boolean(cap?.damageProfile.dealsTrue),
        capSources: capSrc,
        ddDamageSources: ddDamageSlots,
        passiveUnconfirmedInDd: passiveUnconfirmedInDd.length ? passiveUnconfirmedInDd : undefined,
        aaEvaluated,
        hasPercentMaxHp: Boolean(cap?.offensive.hasPercentMaxHp),
        hasOnHit: Boolean(cap?.damageProfile.hasOnHit),
      },
      status: dmgStatus,
      evidenceClassification: dmgEvidenceClass,
      sources: ['CAPABILITY_REGISTRY', 'DDRAGON_FACTS'],
      evidence: `style=${cap?.damageProfile.primaryStyle ?? 'N/A'}, P=[${ddDamageSlots.physical.join(',')}], M=[${ddDamageSlots.magic.join(',')}], T=[${ddDamageSlots.true.join(',')}], AA=${aaEvaluated}, passiveUnconfirmed=[${passiveUnconfirmedInDd.join(',')}]`,
      discrepancies: dmgDiffs.length ? dmgDiffs : undefined,
    };

    // 9. Durability, Healing & Shields
    const profileShieldState = apStates.includes('SHIELD');
    const hasSustainOrDefenseFacts = Boolean(ddHealingSlots.length || ddShieldSlots.length || cap?.defensive.hasPassiveShield || cap?.utility.inflatedResistancesTank || profileShieldState);
    const hasHighPriorSustainWithoutDdTags = Boolean(lane && (lane.laneSustain === 'MEDIUM' || lane.laneSustain === 'HIGH' || lane.laneSustain === 'VERY_HIGH') && !ddHealingSlots.length && !ddShieldSlots.length);
    const durMissingInputs = !lane || !cap || !ddChamp || slotsCovered.length < 5;
    const durStatus: FieldStatus = durMissingInputs
      ? 'UNKNOWN'
      : (!hasSustainOrDefenseFacts && !hasHighPriorSustainWithoutDdTags && (lane.laneSustain === 'LOW' || lane.laneSustain === 'NONE'))
        ? 'VERIFIED'
        : 'PARTIALLY_VERIFIED'; // Ratios numéricos viven tras {{ placeholders }} y sin CommunityDragon
    const durEvidenceClass: EvidenceClassification = durMissingInputs
      ? 'ABSENCE_OF_EVIDENCE'
      : hasSustainOrDefenseFacts ? 'CONFIRMED_PRESENCE' : (hasHighPriorSustainWithoutDdTags ? 'ABSENCE_OF_EVIDENCE' : 'EVIDENCE_OF_ABSENCE');
    if (durStatus !== 'VERIFIED') missingEvidenceFields.push('durabilityHealingShields');
    const durField: AuditedField<ChampionCoverageAuditRecord['durabilityHealingShields']['value']> = {
      value: {
        inflatedResistancesTank: Boolean(cap?.utility.inflatedResistancesTank),
        hasPassiveShield: Boolean(cap?.defensive.hasPassiveShield),
        laneSustain: lane?.laneSustain ?? 'UNKNOWN',
        ddHealingSlots,
        ddShieldSlots,
        profileShieldState,
      },
      status: durStatus,
      evidenceClassification: durEvidenceClass,
      sources: ['CAPABILITY_REGISTRY', 'DATA_DRAGON_JSON', 'LANE_PROFILES'],
      evidence: `tank=${Boolean(cap?.utility.inflatedResistancesTank)}, healSlots=[${ddHealingSlots.join(',')}], shieldSlots=[${ddShieldSlots.join(',')}], sustainPrior=${lane?.laneSustain ?? 'UNKNOWN'}, class=${durEvidenceClass}`,
    };

    // 10. Waveclear, Priority, Siege & Split Push
    const ddAttackRange = typeof rawJson?.stats?.attackrange === 'number' ? rawJson.stats.attackrange : null;
    const capAttackRange = CANONICAL_ATTACK_RANGES[nId] ?? cap?.attackRange ?? 0;
    const rangeConflict = ddAttackRange !== null && capAttackRange !== ddAttackRange;
    if (rangeConflict) {
      const detail = `attackRange cap=${capAttackRange} vs dd=${ddAttackRange}`;
      contradictions.push(`waveclearPrioritySiegeSplit: ${detail}`);
      crossSourceContradictions.push({ championId: champ.id, field: 'waveclearPrioritySiegeSplit', detail });
    }
    // roamPressure es explícitamente UNKNOWN en CHAMPION_LANE_PROFILES; ratings son priors analíticos PARTIALLY_VERIFIED
    const waveStatus: FieldStatus = !lane ? 'UNKNOWN' : rangeConflict ? 'CONFLICTING' : 'PARTIALLY_VERIFIED';
    missingEvidenceFields.push('waveclearPrioritySiegeSplit.roamPressure');
    const waveField: AuditedField<ChampionCoverageAuditRecord['waveclearPrioritySiegeSplit']['value']> = {
      value: {
        waveclear: lane?.waveclear ?? 'UNKNOWN',
        lanePriority: lane?.lanePriority ?? 'UNKNOWN',
        poke: lane?.poke ?? 'UNKNOWN',
        sideLanePressure: lane?.sideLanePressure ?? 'UNKNOWN',
        roamPressure: lane?.roamPressure ?? null,
        effectiveRange: lane?.effectiveRange ?? 'UNKNOWN',
        attackRangeCap: capAttackRange,
        attackRangeDd: ddAttackRange,
      },
      status: waveStatus,
      evidenceClassification: rangeConflict ? 'CONFLICTING' : (!lane ? 'ABSENCE_OF_EVIDENCE' : 'CONFIRMED_PRESENCE'),
      sources: ['LANE_PROFILES', 'CAPABILITY_REGISTRY', 'DATA_DRAGON_JSON'],
      evidence: `waveclear=${lane?.waveclear ?? 'UNKNOWN'}, prio=${lane?.lanePriority ?? 'UNKNOWN'}, split=${lane?.sideLanePressure ?? 'UNKNOWN'}, range=${capAttackRange}`,
    };

    const roamField: AuditedField<string | null> = {
      value: lane?.roamPressure ?? null,
      status: lane?.roamPressure ? 'PARTIALLY_VERIFIED' : 'UNKNOWN',
      evidenceClassification: lane?.roamPressure ? 'CONFIRMED_PRESENCE' : 'ABSENCE_OF_EVIDENCE',
      sources: ['LANE_PROFILES'],
      evidence: lane?.roamPressure ? `roamPressure=${lane.roamPressure}` : 'Sin datos poblados en ChampionLaneProfile.roamPressure (ABSENCE_OF_EVIDENCE / UNKNOWN explícito)',
    };

    // 11. Effect Conditions, Duration & Range
    const hasExplicitDurations = Boolean(ap?.invulnerability?.durationSeconds || ap?.antiAttack?.durationSeconds || models.some(m => m.zone?.durationSeconds || m.ccGuard?.windowSeconds));
    const hasConditionality = Boolean(ap?.appliesStates.some(s => s.conditionality && s.conditionality !== 'ALWAYS_ACTIVE') || models.some(m => m.hasActivationCondition));
    // Community Dragon está NO_DISPONIBLE y DD Q/W/E/R usa {{ ... }} para duraciones/valores numéricos
    const condStatus: FieldStatus = slotsWithPlaceholders.length > 0 || !hasExplicitDurations ? 'PARTIALLY_VERIFIED' : 'VERIFIED';
    if (condStatus !== 'VERIFIED') missingEvidenceFields.push('effectConditionsDurationRange');
    const condField: AuditedField<ChampionCoverageAuditRecord['effectConditionsDurationRange']['value']> = {
      value: {
        slotsWithRangeArray,
        slotsWithCooldownArray,
        slotsWithUnresolvedPlaceholders: slotsWithPlaceholders,
        hasExplicitProfileDurations: hasExplicitDurations,
        hasConditionalAbilities: hasConditionality,
        communityDragonAvailable: KNOWLEDGE_SOURCES.some(s => s.id === 'COMMUNITY_DRAGON' && s.status === 'INTEGRADA'),
      },
      status: condStatus,
      sources: ['DATA_DRAGON_JSON', 'ABILITY_PROFILES', 'ABILITY_MODELS'],
      evidence: `rangeArrays=[${slotsWithRangeArray.join(',')}], cdArrays=[${slotsWithCooldownArray.join(',')}], unresolvedPlaceholders=[${slotsWithPlaceholders.join(',')}], cdragon=NO_DISPONIBLE`,
    };

    // 12. Provenance & Confidence
    const lexicalLowConfidenceFacts = models.reduce((acc, m) => acc + m.facts.filter(f => f.confidence === 'BAJA').length, 0);
    const integratedSources = KNOWLEDGE_SOURCES.filter(s => s.status === 'INTEGRADA').map(s => `${s.id}@${s.version}`);
    const unavailableSources = KNOWLEDGE_SOURCES.filter(s => s.status === 'NO_DISPONIBLE').map(s => s.id);
    const champDiscCount = SLOTS.reduce((acc, s) => acc + (discByChampSlot.get(`${nId}:${s}`)?.length ?? 0), 0);
    const provStatus: FieldStatus = champDiscCount > 0 || unverifiedManualSlots.length > 0 || unavailableSources.length > 0
      ? 'PARTIALLY_VERIFIED'
      : 'VERIFIED';
    if (provStatus !== 'VERIFIED') missingEvidenceFields.push('provenanceAndConfidence');
    const provField: AuditedField<ChampionCoverageAuditRecord['provenanceAndConfidence']['value']> = {
      value: {
        integratedSources,
        unavailableSources,
        unverifiedManualSlots,
        lexicalLowConfidenceFacts,
        discrepancyCount: champDiscCount,
      },
      status: provStatus,
      sources: integratedSources,
      evidence: `discrepancies=${champDiscCount}, manualUnverified=[${unverifiedManualSlots.join(',')}], lowConfFacts=${lexicalLowConfidenceFacts}, unavailable=[${unavailableSources.join(',')}]`,
    };

    const championFields: Array<[string, AuditedField]> = [
      ['identityAndCorrespondence', identityField],
      ['rolesAndPositions', rolesField],
      ['mobilityAndGeometry', mobilityField],
      ['appliedCC', ccField],
      ['protectionAndDefensiveStates', defField],
      ['peelDisengageAndRescue', peelField],
      ['damageProfile', dmgField],
      ['durabilityHealingShields', durField],
      ['waveclearPrioritySiegeSplit', waveField],
      ['roamPressure', roamField],
      ['effectConditionsDurationRange', condField],
      ['provenanceAndConfidence', provField],
    ];

    const fieldCounts: Record<FieldStatus, number> = { VERIFIED: 0, PARTIALLY_VERIFIED: 0, UNKNOWN: 0, CONFLICTING: 0 };
    for (const [fName, fld] of championFields) {
      fieldCounts[fld.status]++;
      championFieldStatusTotals[fld.status]++;
      if (fld.evidenceClassification) {
        absenceClassificationTotals[fld.evidenceClassification]++;
      }
      if (fld.status !== 'VERIFIED') bumpInsufficient(fName);
    }

    const totalUnits = championFields.length + SLOTS.length;
    const weightedUnits =
      (fieldCounts.VERIFIED + abilitySlotCounts.VERIFIED) * 1.0 +
      (fieldCounts.PARTIALLY_VERIFIED + abilitySlotCounts.PARTIALLY_VERIFIED) * 0.5;
    const auditCompletenessScore = +((weightedUnits / totalUnits) * 100).toFixed(1);

    const completelyVerifiedWithoutGaps =
      fieldCounts.UNKNOWN === 0 &&
      fieldCounts.CONFLICTING === 0 &&
      fieldCounts.PARTIALLY_VERIFIED === 0 &&
      abilitySlotCounts.UNKNOWN === 0 &&
      abilitySlotCounts.CONFLICTING === 0 &&
      abilitySlotCounts.PARTIALLY_VERIFIED === 0;

    if (completelyVerifiedWithoutGaps) completelyVerifiedChampions.push(champ.id);
    else partialOrPendingChampions.push(champ.id);

    records.push({
      championId: champ.id,
      championName: champ.name,
      normalizedId: nId,
      ddKey: ddChamp?.key ?? null,
      completelyVerifiedWithoutGaps,
      auditCompletenessScore,
      fieldCounts,
      abilitySlotCounts,
      identityAndCorrespondence: identityField,
      abilities: abilityRecords,
      rolesAndPositions: rolesField,
      mobilityAndGeometry: mobilityField,
      appliedCC: ccField,
      protectionAndDefensiveStates: defField,
      peelDisengageAndRescue: peelField,
      damageProfile: dmgField,
      durabilityHealingShields: durField,
      waveclearPrioritySiegeSplit: waveField,
      roamPressure: roamField,
      effectConditionsDurationRange: condField,
      provenanceAndConfidence: provField,
      contradictions,
      missingEvidenceFields,
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    ddragonVersion: DATA_DRAGON_VERSION,
    totalChampions: records.length,
    totalAbilitySlots: records.length * SLOTS.length,
    completelyVerifiedChampions,
    partialOrPendingChampions,
    championFieldStatusTotals,
    abilitySlotStatusTotals,
    abilitiesWithDiscrepancies,
    fieldsWithInsufficientEvidenceSummary,
    absenceClassificationTotals,
    crossSourceContradictions,
    errorsFixedInStage1B: STAGE_1B_FIXED_ERRORS,
    records,
  };
}
