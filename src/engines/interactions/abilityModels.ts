import { ALL_173_ABILITY_PROFILES } from '../../utils/abilityProfilesData';
import type { AbilityEffectProfile, StateApplication } from '../../utils/abilityEffectProfiles';
import type { AbilityKey, AbilityModel } from './types';

const HARD_CC = new Set(['STUN', 'ROOT', 'SUPPRESSION', 'KNOCKUP', 'POLYMORPH', 'FEAR', 'CHARM', 'TAUNT', 'SLEEP']);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

type Curated = Partial<Omit<AbilityModel, 'championId' | 'key' | 'name' | 'layer'>> & { name?: string };

/**
 * Anotaciones por HABILIDAD (datos de mecánica propios de cada campeón).
 * No contienen pares ni sinergias: las interacciones se derivan por reglas.
 */
const CURATED: Record<string, Curated> = {
  'alistar:W': { name: 'Headbutt', delivery: 'POINT_CLICK', selfDash: true,
    displacement: { kind: 'PUSH', direction: 'AWAY_FROM_SOURCE', sourceDashesToTarget: true, distance: 'MEDIUM' } },
  'briar:E': { name: 'Chilling Scream', delivery: 'SKILLSHOT',
    displacement: { kind: 'TOSS', direction: 'SOURCE_CHOSEN', distance: 'MEDIUM', wallStun: true, interruptible: true },
    note: 'Requiere completar el lanzamiento; la dirección la decide Briar al apuntar.' },
  'poppy:E': { name: 'Heroic Charge', delivery: 'POINT_CLICK', selfDash: true,
    displacement: { kind: 'PUSH', direction: 'AWAY_FROM_SOURCE', sourceDashesToTarget: true, distance: 'SHORT', wallStun: true } },
  'poppy:W': { name: 'Steadfast Presence', delivery: 'SELF',
    zone: { shape: 'AREA', durationSeconds: 2, interruptsEnemyDashes: true },
    note: 'Intercepta dashes enemigos dentro del área; no aplica aturdimiento.' },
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
  'trundle:E': { delivery: 'GROUND_AREA',
    zone: { shape: 'LINE_WALL', actsAsTerrain: true, durationSeconds: 6 },
    displacement: { kind: 'PUSH', direction: 'AWAY_FROM_SOURCE', distance: 'SHORT' } },
};

function keyOf(app: StateApplication): AbilityKey | null {
  const k = app.abilityKey;
  return k === 'AA' ? null : k;
}

function fromProfile(p: AbilityEffectProfile): AbilityModel[] {
  const id = norm(p.championId);
  const map = new Map<AbilityKey, AbilityModel>();
  const get = (k: AbilityKey, name: string): AbilityModel => {
    let m = map.get(k);
    if (!m) {
      m = { championId: id, key: k, name, layer: 'INFERENCIA_MECANICA', hardCc: [], appliesKnockup: false, aoe: false, reliable: false };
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
    if (r.conditionType === 'TARGET_AIRBORNE') m.requiresTargetState = [...(m.requiresTargetState ?? []), 'AIRBORNE'];
    if (r.resultingEffect === 'WALL_STUN' && m.displacement) m.displacement.wallStun = true;
    if (r.resultingEffect === 'WALL_STUN' && !m.displacement) m.displacement = { kind: 'PUSH', direction: 'UNKNOWN', distance: 'UNKNOWN', wallStun: true };
  }
  if (p.terrainCreator) {
    const m = get(p.terrainCreator.abilityKey, p.terrainCreator.abilityName || 'Terreno');
    m.zone = { ...(m.zone ?? { shape: 'LINE_WALL' }), actsAsTerrain: true };
  }
  if (p.ccImmunity) {
    const c = p.ccImmunity;
    const m = get(c.abilityKey, c.abilityName);
    const mode = c.type === 'SPELL_PARRY' ? 'PARRY' : c.type === 'UNSTOPPABLE_DURING_CAST' ? 'UNSTOPPABLE' : c.type === 'CLEANSE' ? 'CLEANSE' : 'IMMUNE';
    m.ccGuard = { mode };
  }
  if (p.spellShield) {
    const m = get(p.spellShield.abilityKey, p.spellShield.abilityName);
    m.ccGuard = { mode: 'SPELL_SHIELD' };
  }
  if (p.antiDash) {
    const m = get(p.antiDash.abilityKey, p.antiDash.abilityName);
    m.zone = { ...(m.zone ?? { shape: 'AREA' }), interruptsEnemyDashes: p.antiDash.blocksDashes };
  }
  return [...map.values()];
}

let cache: Map<string, AbilityModel[]> | null = null;

function build(): Map<string, AbilityModel[]> {
  const out = new Map<string, AbilityModel[]>();
  for (const p of Object.values(ALL_173_ABILITY_PROFILES)) {
    const id = norm(p.championId);
    const models = fromProfile(p);
    // Aplicar anotaciones explícitas sobre/además de lo derivado
    for (const [ck, cv] of Object.entries(CURATED)) {
      const [cid, key] = ck.split(':');
      if (cid !== id) continue;
      let m = models.find(x => x.key === key);
      if (!m) {
        m = { championId: id, key: key as AbilityKey, name: cv.name ?? key, layer: 'MECANICA_CONFIRMADA', hardCc: [], appliesKnockup: false, aoe: false, reliable: false };
        models.push(m);
      }
      Object.assign(m, { ...cv, layer: 'MECANICA_CONFIRMADA' as const, name: cv.name ?? m.name });
      if (cv.displacement && m.displacement && cv.displacement !== m.displacement) m.displacement = { ...cv.displacement };
    }
    out.set(id, models);
  }
  return out;
}

export function getAbilityModels(championId: string): AbilityModel[] {
  cache ??= build();
  return cache.get(norm(championId)) ?? [];
}
