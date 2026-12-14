import { ALL_173_ABILITY_PROFILES } from '../../utils/abilityProfilesData';
import type { AbilityEffectProfile, StateApplication } from '../../utils/abilityEffectProfiles';
import { getChampionCapabilities } from '../../utils/championCapabilities';
import DD from '../../data/ddragonAbilityFacts.json';
import DD_DISCREPANCIES from '../../data/ddragonDiscrepancies.json';
import type { AbilityKey, AbilityModel, ModelFact, FactConfidence } from './types';

interface DdFact { prop: string; value: string; method: string; confidence: FactConfidence; evidence: string; condition?: string }
interface DdAbility { selfCast?: boolean; slot: string; name: string; ref: string; description: string; facts: DdFact[] }
interface DdChampion { abilities: DdAbility[] }
const DD_DATA = DD as unknown as { version: string; champions: Record<string, DdChampion> };
export const DATA_DRAGON_VERSION = DD_DATA.version;
const DD_BY_NORM = new Map(Object.entries(DD_DATA.champions).map(([id, c]) => [id.toLowerCase().replace(/[^a-z0-9]/g, ''), c]));

const UNVERIFIED_DISCREPANCY_KEYS = new Set(
  ((DD_DISCREPANCIES as { items?: Array<{ champion: string; slot: string; state: string; class: string }> }).items || [])
    .filter(i => i.class === 'REQUIERE_VERIFICACION' || i.class === 'DATO_DESACTUALIZADO')
    .map(i => `${i.champion.toLowerCase().replace(/[^a-z0-9]/g, '')}:${i.slot}:${i.state}`)
);

const HARD_CC = new Set(['STUN', 'ROOT', 'SUPPRESSION', 'KNOCKUP', 'POLYMORPH', 'FEAR', 'CHARM', 'TAUNT', 'SLEEP']);
const CROSS_CONFIRMABLE_BOOL_PROPS = new Set(['SPELL_SHIELD', 'UNSTOPPABLE', 'CLEANSES', 'UNTARGETABLE', 'INVULNERABLE', 'INTERCEPTS_DASHES', 'INTERRUPTS_CHANNEL']);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

type Curated = Partial<Omit<AbilityModel, 'championId' | 'key' | 'name' | 'layer'>> & { name?: string };

/**
 * Anotaciones por HABILIDAD (datos de mecánica propios de cada campeón).
 * No contienen pares ni sinergias: las interacciones se derivan por reglas.
 * Todas las geometrías/direcciones manuales permanecen marcadas NO_VERIFICADO.
 */
const CURATED: Record<string, Curated> = {
  'alistar:W': { name: 'Headbutt', delivery: 'POINT_CLICK', selfDash: true,
    displacement: { kind: 'PUSH', direction: 'AWAY_FROM_SOURCE', sourceDashesToTarget: true, distance: 'MEDIUM' } },
  'briar:E': { name: 'Chilling Scream', delivery: 'SKILLSHOT',
    displacement: { kind: 'TOSS', direction: 'SOURCE_CHOSEN', distance: 'MEDIUM', wallStun: true, interruptible: true },
    note: 'Requiere completar el lanzamiento; la dirección la decide Briar al apuntar.' },
  'poppy:E': { name: 'Heroic Charge', delivery: 'POINT_CLICK', selfDash: true,
    displacement: { kind: 'PUSH', direction: 'AWAY_FROM_SOURCE', sourceDashesToTarget: true, distance: 'SHORT', wallStun: true } },
  'anivia:W': { name: 'Crystallize', delivery: 'GROUND_AREA', zone: { shape: 'LINE_WALL', actsAsTerrain: true, durationSeconds: 5 } },
  'anivia:R': { name: 'Glacial Storm', delivery: 'GROUND_AREA',
    zone: { shape: 'AREA', slows: true, damages: true, durationSeconds: 5 },
    note: 'Zona de daño y ralentización; no aplica aturdimiento.' },
  'veigar:E': { name: 'Event Horizon', delivery: 'GROUND_AREA',
    zone: { shape: 'PERIMETER_RING', delayedSeconds: 0.5, durationSeconds: 3, crossingStun: true } },
  'fiora:W': { name: 'Riposte', delivery: 'SELF',
    ccGuard: { mode: 'PARRY', windowSeconds: 0.75, returnsStunToSource: true } },
  'fiora:Q': { name: 'Lunge', delivery: 'SKILLSHOT', selfDash: true },
  'malphite:R': { name: 'Unstoppable Force', delivery: 'GROUND_AREA', aoe: true, reliable: true,
    ccGuard: { mode: 'UNSTOPPABLE' } },
  'blitzcrank:Q': { delivery: 'SKILLSHOT',
    displacement: { kind: 'PULL', direction: 'TOWARD_SOURCE', distance: 'LONG' } },
  'thresh:Q': { delivery: 'SKILLSHOT',
    displacement: { kind: 'PULL', direction: 'TOWARD_SOURCE', distance: 'LONG', interruptible: true } },
  'gragas:R': { delivery: 'GROUND_AREA', aoe: true,
    displacement: { kind: 'PUSH', direction: 'AWAY_FROM_SOURCE', distance: 'MEDIUM' } },
  'leesin:R': { delivery: 'POINT_CLICK',
    displacement: { kind: 'PUSH', direction: 'AWAY_FROM_SOURCE', distance: 'MEDIUM' } },
  // Retraso de muerte condicionado a baja (Data Dragon: "delaying their death and potentially saving them if they get a takedown").
  'renata:W': { name: 'Bailout', delivery: 'POINT_CLICK', delaysDeath: { savesOnTakedown: true },
    note: 'El aliado sigue luchando durante la ventana; una baja dentro de ella puede salvarlo.' },
  // Rend: daño escalonado por lanzas acumuladas; la baja reinicia el enfriamiento (consejo de maestría del códice).
  'kalista:E': { name: 'Rend', delivery: 'SELF', takedownReset: true,
    note: 'Las lanzas se acumulan con ataques; si Rend consigue la baja, el enfriamiento se reinicia.' },
  'trundle:E': { delivery: 'GROUND_AREA',
    zone: { shape: 'LINE_WALL', actsAsTerrain: true, durationSeconds: 6 },
    displacement: { kind: 'PUSH', direction: 'AWAY_FROM_SOURCE', distance: 'SHORT' } },
};

function keyOf(app: StateApplication): AbilityKey | null {
  const k = app.abilityKey;
  return k === 'AA' ? null : k;
}

function profileFact(id: string, key: AbilityKey, prop: string, value: string): ModelFact {
  return {
    prop,
    value,
    source: 'PERFIL_MECANICO',
    version: 'local',
    ref: `abilityProfilesData#${id}.${key}`,
    method: 'PERFIL_EXISTENTE',
    confidence: 'MEDIA',
    validation: 'UNA_FUENTE',
  };
}

function fromProfile(p: AbilityEffectProfile): AbilityModel[] {
  const id = norm(p.championId);
  const map = new Map<AbilityKey, AbilityModel>();
  const get = (k: AbilityKey, name: string): AbilityModel => {
    let m = map.get(k);
    if (!m) {
      m = { championId: id, key: k, name, layer: 'INFERENCIA_MECANICA', hardCc: [], appliesKnockup: false, aoe: false, reliable: false, facts: [] };
      map.set(k, m);
    }
    return m;
  };
  for (const a of p.appliesStates) {
    const k = keyOf(a); if (!k) continue;
    const m = get(k, a.abilityName);
    if (HARD_CC.has(a.state) && !m.hardCc.includes(a.state)) m.hardCc.push(a.state);
    if (a.state === 'KNOCKUP') m.appliesKnockup = true;
    if (a.areaOfEffect) m.aoe = true;
    if (String(a.reliability).toUpperCase().includes('GUARANT') || String(a.reliability).toUpperCase() === 'HIGH') m.reliable = true;
    if (a.state === 'DISPLACEMENT' && !m.displacement) {
      // Hay desplazamiento pero el perfil no dice dirección: UNKNOWN (no se asume)
      m.displacement = { kind: 'PUSH', direction: 'UNKNOWN', distance: 'UNKNOWN' };
    }
  }
  for (const r of p.reactsToStates) {
    const k = r.abilityKey === 'AA' ? null : r.abilityKey; if (!k) continue;
    const m = get(k, r.abilityName);
    if (r.conditionType === 'TARGET_AIRBORNE') {
      m.requiresTargetState = [...(m.requiresTargetState ?? []), 'AIRBORNE'];
      m.facts.push(profileFact(id, k, 'REQUIRES_TARGET_STATE', 'AIRBORNE'));
    }
    if (r.resultingEffect === 'WALL_STUN' && m.displacement) m.displacement.wallStun = true;
    if (r.resultingEffect === 'WALL_STUN' && !m.displacement) m.displacement = { kind: 'PUSH', direction: 'UNKNOWN', distance: 'UNKNOWN', wallStun: true };
  }
  if (p.terrainCreator) {
    const m = get(p.terrainCreator.abilityKey, p.terrainCreator.abilityName || 'Terreno');
    m.zone = { ...(m.zone ?? { shape: 'LINE_WALL' }), actsAsTerrain: true };
    m.facts.push(profileFact(id, p.terrainCreator.abilityKey, 'ACTS_AS_TERRAIN', 'true'));
  }
  if (p.ccImmunity) {
    const c = p.ccImmunity;
    const m = get(c.abilityKey, c.abilityName);
    const mode = c.type === 'SPELL_PARRY' ? 'PARRY' : c.type === 'UNSTOPPABLE_DURING_CAST' ? 'UNSTOPPABLE' : c.type === 'CLEANSE' ? 'CLEANSE' : 'IMMUNE';
    m.ccGuard = { mode };
    if (mode === 'UNSTOPPABLE' || mode === 'IMMUNE') m.facts.push(profileFact(id, c.abilityKey, 'UNSTOPPABLE', 'true'));
    if (mode === 'CLEANSE') m.facts.push(profileFact(id, c.abilityKey, 'CLEANSES', 'true'));
  }
  if (p.spellShield) {
    const m = get(p.spellShield.abilityKey, p.spellShield.abilityName);
    m.ccGuard = { mode: 'SPELL_SHIELD' };
    m.facts.push(profileFact(id, p.spellShield.abilityKey, 'SPELL_SHIELD', 'true'));
  }
  if (p.invulnerability) {
    const inv = p.invulnerability;
    const m = get(inv.abilityKey, inv.abilityName);
    if (inv.type === 'UNTARGETABLE') {
      m.untargetable = true;
      m.facts.push(profileFact(id, inv.abilityKey, 'UNTARGETABLE', 'true'));
    } else if (inv.type === 'INVULNERABLE' || inv.type === 'DAMAGE_IMMUNITY') {
      m.invulnerable = true;
      m.facts.push(profileFact(id, inv.abilityKey, 'INVULNERABLE', 'true'));
    }
  }
  if (p.antiDash && p.antiDash.type === 'ANTI_DASH_ZONE' && p.antiDash.blocksDashes) {
    const m = get(p.antiDash.abilityKey, p.antiDash.abilityName);
    m.zone = { ...(m.zone ?? { shape: 'AREA' }), interceptsDashes: true };
    m.facts.push(profileFact(id, p.antiDash.abilityKey, 'INTERCEPTS_DASHES', 'true'));
  } else if (p.antiDash && p.antiDash.type === 'GROUNDING') {
    const m = get(p.antiDash.abilityKey, p.antiDash.abilityName);
    m.zone = { ...(m.zone ?? { shape: 'AREA' }), groundsTargets: true };
    m.facts.push(profileFact(id, p.antiDash.abilityKey, 'GROUNDS_ZONE', 'true'));
  }
  if (p.interruptsChannel) {
    for (const ic of p.interruptsChannel) {
      const m = get(ic.abilityKey, ic.abilityName);
      m.interruptsChannel = true;
      m.interruptsTarget = true;
      if (ic.areaOfEffect) m.aoe = true;
      m.facts.push(profileFact(id, ic.abilityKey, 'INTERRUPTS_CHANNEL', 'true'));
    }
  }
  if (p.channeledSpell) {
    const ch = p.channeledSpell;
    const m = get(ch.abilityKey, ch.abilityName);
    m.channeled = {
      isUltimate: ch.isUltimate,
      canBeInterrupted: Boolean(ch.canBeInterruptedBySilence || ch.canBeInterruptedByHardCC),
      isDefensive: ch.isDefensiveChannel,
    };
    m.facts.push(profileFact(id, ch.abilityKey, 'CHANNELED_SPELL', 'true'));
  }
  return [...map.values()];
}

let cache: Map<string, AbilityModel[]> | null = null;

function build(): Map<string, AbilityModel[]> {
  const out = new Map<string, AbilityModel[]>();
  for (const p of Object.values(ALL_173_ABILITY_PROFILES)) {
    const id = norm(p.championId);
    const models = fromProfile(p);
    for (const m of models) {
      for (const st of profileStates(p, m.key)) {
        const isPending = UNVERIFIED_DISCREPANCY_KEYS.has(`${id}:${m.key}:${st}`);
        m.facts.push({
          prop: 'STATUS',
          value: st,
          source: 'PERFIL_MECANICO',
          version: 'local',
          ref: `abilityProfilesData#${id}.${m.key}`,
          method: 'PERFIL_EXISTENTE',
          confidence: isPending ? 'BAJA' : 'MEDIA',
          validation: isPending ? 'NO_VERIFICADO' : 'UNA_FUENTE',
          ...(isPending ? { condition: 'PENDIENTE_VERIFICACION_DDRAGON' } : {}),
        });
      }
    }
    overlayDataDragon(id, models);
    // Aplicar anotaciones explícitas sobre/además de lo derivado: las propiedades geométricas manuales siguen NO_VERIFICADO
    for (const [ck, cv] of Object.entries(CURATED)) {
      const [cid, key] = ck.split(':');
      if (cid !== id) continue;
      let m = models.find(x => x.key === key);
      if (!m) {
        m = { championId: id, key: key as AbilityKey, name: cv.name ?? key, layer: 'INFERENCIA_MECANICA', hardCc: [], appliesKnockup: false, aoe: false, reliable: false, facts: [] };
        models.push(m);
      }
      const keepFacts = m.facts;
      const hasConfirmedStatus = keepFacts.some(f => f.validation === 'CONFIRMADO_POR_DOS_FUENTES');
      const hasOnlyManualSpatial = ['displacement', 'zone', 'ccGuard', 'selfDash', 'delivery', 'delaysDeath', 'takedownReset'].some(prop => (cv as any)[prop] !== undefined);
      const nextLayer = hasConfirmedStatus && !hasOnlyManualSpatial ? 'MECANICA_CONFIRMADA' as const : 'INFERENCIA_MECANICA' as const;
      Object.assign(m, { ...cv, layer: nextLayer, name: cv.name ?? m.name, facts: keepFacts });
      for (const prop of ['displacement', 'zone', 'ccGuard', 'selfDash', 'delivery', 'delaysDeath', 'takedownReset'] as const) if ((cv as any)[prop] !== undefined) m.facts.push({ prop: prop.toUpperCase(), value: JSON.stringify((cv as any)[prop]), source: 'ENRIQUECIMIENTO_MANUAL', version: DATA_DRAGON_VERSION, ref: `abilityModels.ts#CURATED[${ck}]`, method: 'ANOTACION_POR_HABILIDAD', confidence: 'MEDIA', validation: 'NO_VERIFICADO' });
      if (cv.displacement && m.displacement && cv.displacement !== m.displacement) m.displacement = { ...cv.displacement };
      if (m.zone && m.zone.slows === undefined && keepFacts.some(f => f.prop === 'STATUS' && f.value === 'SLOW' && !f.condition)) {
        m.zone.slows = true;
      }
    }
    for (const m of models) {
      if (m.facts.some(f => f.validation === 'CONFIRMADO_POR_DOS_FUENTES') && !m.facts.some(f => f.validation === 'NO_VERIFICADO' && f.source === 'ENRIQUECIMIENTO_MANUAL')) {
        m.layer = 'MECANICA_CONFIRMADA';
      }
    }
    out.set(id, models);
  }
  return out;
}

export function getAbilityModels(championId: string): AbilityModel[] {
  cache ??= build();
  return cache.get(norm(championId)) ?? [];
}

function profileStates(p: AbilityEffectProfile, key: AbilityKey): string[] {
  return [...new Set(p.appliesStates.filter(a => a.abilityKey === key).map(a => String(a.state)))];
}

/** Superpone hechos de Data Dragon sobre el modelo: reglas generales, sin nombres de campeón. */
function overlayDataDragon(id: string, models: AbilityModel[]) {
  const dd = DD_BY_NORM.get(id);
  if (!dd) return;
  for (const ab of dd.abilities) {
    const key = ab.slot as AbilityKey;
    let m = models.find(x => x.key === key);
    if (ab.slot === 'P' && !m && ab.facts.length === 0) continue;
    if (!m) {
      m = { championId: id, key, name: ab.name, layer: 'INFERENCIA_MECANICA', hardCc: [], appliesKnockup: false, aoe: false, reliable: false, facts: [] };
      models.push(m);
    }
    if (ab.selfCast) {
      m.selfCast = true;
      m.facts.push({ prop: 'SELF_CAST', value: 'true', source: 'DATA_DRAGON', version: DATA_DRAGON_VERSION, ref: ab.ref, method: 'RANGE_ARRAY_ALL_ZERO', confidence: 'MEDIA', validation: 'UNA_FUENTE' });
    }
    m.official = { spellName: ab.name, description: ab.description, ref: ab.ref, version: DATA_DRAGON_VERSION };
    const profileStatus = new Set(m.facts.filter(f => f.source === 'PERFIL_MECANICO' && f.prop === 'STATUS').map(f => f.value));
    const profileProps = new Set(m.facts.filter(f => f.source === 'PERFIL_MECANICO').map(f => f.prop));
    const hasZoneFact = ab.facts.some(f => f.prop === 'CREATES_ZONE' || f.prop === 'CREATES_WALL');

    for (const f of ab.facts) {
      const base = { prop: f.prop, value: f.value, source: 'DATA_DRAGON' as const, version: DATA_DRAGON_VERSION, ref: ab.ref, method: f.method, confidence: f.confidence, condition: f.condition };
      const isPending = f.prop === 'STATUS' && UNVERIFIED_DISCREPANCY_KEYS.has(`${id}:${key}:${f.value}`);
      const twoSourceStatus = f.prop === 'STATUS' && !f.condition && profileStatus.has(f.value) && !isPending;
      const twoSourceBool = CROSS_CONFIRMABLE_BOOL_PROPS.has(f.prop) && f.confidence !== 'BAJA' && !f.condition && profileProps.has(f.prop);
      const validation = twoSourceStatus || twoSourceBool ? 'CONFIRMADO_POR_DOS_FUENTES' as const : 'UNA_FUENTE' as const;
      m.facts.push({ ...base, validation });

      // Marcar hecho espejo en PERFIL_MECANICO como CONFIRMADO_POR_DOS_FUENTES cuando Data Dragon lo confirma
      if (twoSourceBool) {
        for (const pf of m.facts) {
          if (pf.source === 'PERFIL_MECANICO' && pf.prop === f.prop) pf.validation = 'CONFIRMADO_POR_DOS_FUENTES';
        }
      }

      if (f.prop === 'SELF_STATUS') {
        continue;
      } else if (f.prop === 'STATUS' && f.condition === 'INTERCEPTA_DASH') {
        m.zone = { ...(m.zone ?? { shape: 'AREA' as const }), interceptsDashes: true, onIntercept: [...new Set([...(m.zone?.onIntercept ?? []), `STATUS:${f.value}`])] };
      } else if (f.prop === 'DAMAGE' && f.condition === 'INTERCEPTA_DASH') {
        m.zone = { ...(m.zone ?? { shape: 'AREA' as const }), interceptsDashes: true, onIntercept: [...new Set([...(m.zone?.onIntercept ?? []), `DAMAGE:${f.value}`])] };
      } else if (f.prop === 'STATUS' && !f.condition) {
        if (HARD_CC.has(f.value) && !m.hardCc.includes(f.value)) m.hardCc.push(f.value);
        if (f.value === 'KNOCKUP') m.appliesKnockup = true;
        if (f.value === 'DISPLACEMENT' && !m.displacement) m.displacement = { kind: 'PUSH', direction: 'UNKNOWN', distance: 'UNKNOWN' };
        if (f.value === 'SLOW' && m.zone) m.zone.slows = true;
      } else if (f.prop === 'INTERCEPTS_DASHES') {
        if (ab.slot !== 'P' && (hasZoneFact || m.zone)) {
          m.zone = { ...(m.zone ?? { shape: 'AREA' as const }), interceptsDashes: true };
        }
      } else if (f.prop === 'DASHES_SELF' && m.selfDash === undefined) {
        m.selfDash = true;
      } else if (f.prop.startsWith('DELIVERY_')) {
        m.deliveryKinds = [...new Set([...(m.deliveryKinds ?? []), f.prop.slice(9)])];
      } else if (f.prop === 'DISPLACE_DIRECTION' && !f.condition) {
        if (!m.displacement) m.displacement = { kind: 'PUSH', direction: 'UNKNOWN', distance: 'UNKNOWN' };
        if (m.displacement.direction === 'UNKNOWN') {
          m.displacement.direction = f.value as 'AWAY_FROM_SOURCE' | 'TOWARD_SOURCE';
          m.displacement.kind = f.value === 'TOWARD_SOURCE' ? 'PULL' : 'PUSH';
        }
      } else if (f.prop === 'INTERRUPTS_CHANNEL') {
        m.interruptsChannel = true;
        m.interruptsTarget = true;
      } else if (f.prop === 'INTERRUPTS_TARGET') {
        m.interruptsTarget = true;
      } else if (f.prop === 'CHANNELED') {
        if (!m.channeled) m.channeled = { isUltimate: key === 'R', canBeInterrupted: true };
      } else if (f.prop === 'RECAST') {
        m.recastable = true;
      } else if (f.prop === 'ACTIVATION_CONDITION') {
        m.hasActivationCondition = true;
      } else if (f.prop === 'UNTARGETABLE') {
        m.untargetable = true;
      } else if (f.prop === 'INVULNERABLE') {
        m.invulnerable = true;
      } else if (f.prop === 'UNSTOPPABLE' && !m.ccGuard) {
        m.ccGuard = { mode: 'UNSTOPPABLE' };
      } else if (f.prop === 'SPELL_SHIELD' && !m.ccGuard) {
        m.ccGuard = { mode: 'SPELL_SHIELD' };
      } else if (f.prop === 'CLEANSES' && !m.ccGuard) {
        m.ccGuard = { mode: 'CLEANSE' };
      } else if (f.prop === 'COLLISION_STUN' && m.displacement) {
        m.displacement.wallStun = true;
      }
    }
  }
}

/** Hechos de un modelo para un conjunto de propiedades (procedencia verificable). */
export function factsOf(m: AbilityModel, props: string[]): ModelFact[] {
  return m.facts.filter(f => props.includes(f.prop));
}

export interface AbilityMobilityGuardProfile {
  hasAnyDash: boolean;
  hasStoppableDash: boolean;
  hasUnstoppableDash: boolean;
  hasAllDashesUnstoppable: boolean;
  hasAnyUnstoppable: boolean;
  hasSustainedCCImmunity: boolean;
  stoppableDashKeys: AbilityKey[];
  unstoppableDashKeys: AbilityKey[];
}

const mobilityGuardCache = new Map<string, AbilityMobilityGuardProfile>();

/**
 * Clasificación por habilidad de movilidad (dashes/cargas) vs guardias de CC (imparable/inmunidad).
 * Evita generalizar un UNSTOPPABLE puntual (p.ej. Ornn W, Fiora W, Vi R) al kit completo.
 */
export function getAbilityMobilityGuardProfile(championId: string): AbilityMobilityGuardProfile {
  const normId = norm(championId);
  const cached = mobilityGuardCache.get(normId);
  if (cached) return cached;

  const models = getAbilityModels(normId);
  const cap = getChampionCapabilities(normId);
  const prof = ALL_173_ABILITY_PROFILES[normId];

  const dashModels = models.filter(m => Boolean(m.selfDash));
  const isModelUnstoppable = (m: AbilityModel) =>
    m.ccGuard?.mode === 'UNSTOPPABLE' || m.ccGuard?.mode === 'IMMUNE';

  const unstoppableDashKeys = dashModels.filter(isModelUnstoppable).map(m => m.key);
  const stoppableDashKeys = dashModels.filter(m => !isModelUnstoppable(m)).map(m => m.key);

  const hasAnyUnstoppable = models.some(isModelUnstoppable);
  const hasSustainedCCImmunity = prof?.ccImmunity?.type === 'TOTAL_IMMUNITY';

  const capHasMobilityDash = Boolean(
    (cap.mobility.hasDashes || cap.mobility.hasLinearCharge) && !cap.mobility.requiresAllyTarget
  );
  const unmodeledDashStoppable = capHasMobilityDash && dashModels.length === 0 && !hasSustainedCCImmunity;

  const hasUnstoppableDash = unstoppableDashKeys.length > 0;
  const hasStoppableDash = stoppableDashKeys.length > 0 || unmodeledDashStoppable;
  const hasAnyDash = dashModels.length > 0 || capHasMobilityDash;
  const hasAllDashesUnstoppable = hasUnstoppableDash && !hasStoppableDash;

  const result: AbilityMobilityGuardProfile = {
    hasAnyDash,
    hasStoppableDash,
    hasUnstoppableDash,
    hasAllDashesUnstoppable,
    hasAnyUnstoppable,
    hasSustainedCCImmunity,
    stoppableDashKeys,
    unstoppableDashKeys,
  };
  mobilityGuardCache.set(normId, result);
  return result;
}
