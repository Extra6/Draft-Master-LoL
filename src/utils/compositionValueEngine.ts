/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { directionalSection1, directionalSection2, directionalSection3, directionalSection4, directionalSection5, directionalSection6, directionalSection7, directionalSection8, type DirectionalCtx } from './compositionDirectional';
import { OFFICIAL_173_CHAMPIONS } from './officialChampionsData';
import { getChampionCapabilities, ChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile, ChampionLaneProfile, LaneRating } from './championLaneProfiles';
import { isGeneralizedSplitPusher, isPeelerChampion } from './relationshipEngine';
import { getChampionRoleProfile, getRoleViabilityAssessment } from './championRoles';
import { getAbilityModels } from '../engines/interactions';
import { analyzeHolisticInteraction, buildHolisticProfile, isMajorTrueDamageThreat } from '../engines/composition/compInteractionEngine';
import { buildScenarioMatrix, buildConcreteCoachingPlan } from '../engines/composition/scenarioReasoningEngine';
export { isMajorTrueDamageThreat };

export * from './compositionValueTypes';
import { evaluateTemporalComparison, analyzeJungleLaneDependencies } from './compositionTemporal';
import { compileDraftBoardIR, type DraftBoardIR } from '../engines/canonical';
import { draftKey } from '../engines/decision/draftModel';
import type { DraftSlot, DraftState, Side } from '../types';
import type { Role, TeamCompositionParticipant, CompositionMatchupInput, CompositionVerdict, InteractionBreakdown, DraftPhase, WinConditionState, DraftCompletenessInfo, LedgerCategory, MechanicalTraceEvent, CompositionValueAnalysis, CompositionSynergyBreakdown, DamageType, TeamSystemProfile, RoleResourceEconomy } from './compositionValueTypes';
export type { Role, TeamCompositionParticipant, CompositionMatchupInput, CompositionVerdict, InteractionBreakdown, DraftPhase, WinConditionState, DraftCompletenessInfo, LedgerCategory, MechanicalTraceEvent, CompositionValueAnalysis, CompositionSynergyBreakdown, DamageType, TeamSystemProfile, RoleResourceEconomy };

/**
 * Converts discrete LaneRating to a numeric intensity level (0 to 4).
 */
export function ratingToLevel(rating?: LaneRating): number {
  switch (rating) {
    case 'VERY_HIGH': return 4;
    case 'HIGH': return 3;
    case 'MEDIUM': return 2;
    case 'LOW': return 1;
    case 'NONE':
    default: return 0;
  }
}

/**
 * Normalizes champion IDs to lower-case alphanumeric canonical string
 */
export function normalizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/**
 * Derives primary combat damage type derived purely from factual champion capabilities.
 * ZERO tag/class heuristics, ZERO hardcoded champion lists.
 */
export function deriveChampionDamageType(championId: string, cap: ChampionCapabilities | null): DamageType {
  if (cap?.damageProfile?.primaryStyle) {
    return cap.damageProfile.primaryStyle;
  }
  return 'PHYSICAL';
}

function symmetricRound(val: number): number {
  return val >= 0 ? Math.round(val) : -Math.round(-val);
}

export function mapShiftToCompositionValue(totalShift: number, saturationThreshold = 42.0): number {
  if (totalShift === 0) return 50;
  const u = Math.max(-1.0, Math.min(1.0, totalShift / saturationThreshold));
  const g = 1.5 * u - 0.5 * Math.pow(u, 3);
  const dampenedShift = g * 50.0;
  const shift = symmetricRound(dampenedShift);
  return Math.max(0, Math.min(100, 50 + shift));
}

/**
 * EXPERIMENTAL (solo con `smoothComposition: true`): mapeo impar, continuo y acotado (tanh)
 * sin codo de saturación ni pendiente abrupta alrededor de 0. Simetría exacta: f(0)=50, f(-x)=100-f(x).
 */
export function mapShiftToCompositionValueSmooth(totalShift: number, scale = 50.0): number {
  if (totalShift === 0) return 50;
  const dampenedShift = Math.tanh(totalShift / scale) * 50.0;
  const shift = symmetricRound(dampenedShift);
  return Math.max(0, Math.min(100, 50 + shift));
}

const COMP_WIN_CONDITION_LABELS_ES: Record<string, string> = {
  FRONT_TO_BACK_TEAMFIGHT: 'Pelea Agrupada Front-to-Back',
  DIVE_ASSASSINATION: 'Dive Coordinado a Retaguardia',
  ANTI_DIVE_PEEL: 'Anti-Dive y Pelado Defensivo',
  WOMBO_COMBO: 'Wombo Combo en Área',
  POKE_SIEGE: 'Poke y Asedio a Distancia',
  SPLIT_PUSH_PRESSURE: 'Presión Lateral 1-3-1',
  PICK_ISOLATION: 'Aislamiento y Picks en Rotación',
  CATCH_COLLAPSE: 'Emboscada y Colapso Numérico',
  PROTECT_THE_HYPERCARRY: 'Protección de Hipercarry',
  SCALING_INSURANCE: 'Seguro de Escalado Tardío',
  OBJECTIVE_CONTROL: 'Control de Foso y Objetivos',
  EARLY_TEMPO_SNOWBALL: 'Tempo Temprano y Snowball',
  DISENGAGE_COUNTER_ENGAGE: 'Desenganche y Contra-Iniciación',
  SIDE_LANE_PRESSURE: 'Presión Constante de Carriles Laterales',
  ZONE_CONTROL: 'Control de Zonas y Terreno',
  SKIRMISH_PRESSURE: 'Escaramuza y Presión de Río',
};

function formatWinConditionEs(wc: string): string {
  return COMP_WIN_CONDITION_LABELS_ES[wc] || wc;
}

const STRATEGIC_TEXT_ES_MAP: Array<[RegExp, string]> = [
  [/Allied unstoppable initiation follow-up is reset by enemy displacement peel/i, 'La continuidad de la iniciación imparable aliada puede ser reiniciada por desplazamientos defensivos rivales tras el impacto'],
  [/Allied unstoppable initiation guarantees fight starts on enemy formations/i, 'La iniciación imparable aliada garantiza inicios de pelea fiables sobre la formación rival'],
  [/Allied forward dash initiation is directly cancelled by enemy anti-dash zones/i, 'La iniciación con desplazamiento frontal aliada es cancelada directamente por zonas anti-dash rivales'],
  [/Allied forward initiation is reliably reset by enemy displacement peel/i, 'La iniciación frontal aliada puede ser reiniciada con facilidad por herramientas de desenganche rival'],
  [/Allied forward initiation reliably dictates 5v5 fight starts against enemy formations/i, 'La iniciación frontal aliada dicta el inicio de peleas 5v5 sobre la formación enemiga'],
  [/Allied unstoppable charge follow-up is reset by enemy displacement peel/i, 'La embestida imparable aliada pierde continuidad frente a desplazamientos de desenganche rival tras el choque'],
  [/Allied linear charge guarantees heavy fight collapse onto enemy formations/i, 'La carga lineal imparable garantiza colapsos directos sobre la formación enemiga'],
  [/Allied linear charge initiation is halted by enemy anti-dash zones/i, 'La carga lineal aliada queda detenida por zonas anti-dash rivales'],
  [/Allied linear charge initiation is reliably reset by enemy displacement peel/i, 'La carga lineal aliada es reiniciada por herramientas de desenganche rival'],
  [/Allied linear charge commands decisive initiation onto enemy formations/i, 'La carga lineal aliada impone iniciación directa sobre la formación rival'],
  [/Allied instant blink initiation is immediately controlled by enemy point-and-click crowd control/i, 'La iniciación por destello queda controlada de inmediato por control de masas directo rival'],
  [/Allied blink engagement spacing is rapidly reset by enemy displacement peel/i, 'La distancia tras la entrada con destello es reiniciada rápidamente por desplazamientos de pelado rival'],
  [/Allied instant blink engage commands direct access onto enemy carries/i, 'La iniciación instantánea por destello accede directamente a los carries rivales'],
  [/Grab initiation risks pulling lethal enemy divers directly onto vulnerable allied carries/i, 'Atraer con gancho a iniciadores rivales conlleva riesgo de acercarlos a una retaguardia sin pelado'],
  [/Allied projectile pick tools are intercepted by enemy defensive walls/i, 'Los proyectiles de captura aliados pueden ser interceptados por muros defensivos rivales'],
  [/Allied grab pick is absorbed by targeted spell shield/i, 'Las capturas con gancho aliadas pueden ser absorbidas por escudos antihechizos rivales'],
  [/Allied grab skillshots are heavily screened by durable enemy frontline anchors/i, 'Los ganchos aliados quedan bloqueados con facilidad por la primera línea resistente rival'],
  [/Allied projectile hooks command lethal pick threats into enemy river corridors/i, 'Los ganchos aliados generan amenaza constante de captura sobre accesos de río'],
  [/Allied ranged pick initiates are intercepted by defensive projectile wall/i, 'Los proyectiles de captura a distancia son interceptados por muros defensivos rivales'],
  [/Allied ranged pick is absorbed cleanly by spell shield/i, 'La herramienta de captura a distancia puede ser absorbida por escudos antihechizos rivales'],
  [/Allied long-range crowd control generates decisive catch potential onto enemy carries/i, 'El control a larga distancia genera potencial decisivo de captura sobre carries enemigos'],
  [/Allied ranged area initiation is safely absorbed by target spell shield/i, 'La iniciación a distancia en área puede ser absorbida por escudos antihechizos clave'],
  [/Allied ranged area control commands fight initiation without placing initiator into melee danger/i, 'El control en área a distancia permite iniciar peleas sin exponer al iniciador en cuerpo a cuerpo'],
  [/Allied melee walking engage is easily repelled by enemy disengage tools/i, 'La entrada cuerpo a cuerpo a pie queda fácilmente frenada por herramientas de desenganche rival'],
  [/Allied melee area initiation collapses onto unpeeled enemy formation/i, 'La iniciación cuerpo a cuerpo en área colapsa con fuerza sobre una formación sin pelado suficiente'],
  [/Allied dive entry breaks through enemy anti-dash denial via spell shield/i, 'La entrada en dive atraviesa zonas anti-dash apoyada en escudo antihechizos'],
  [/Allied dive entry is cancelled by enemy anti-dash denial/i, 'La entrada en dive aliada es interrumpida por zonas anti-dash rivales'],
  [/Allied dive angles are neutralized by enemy targeted point-and-click crowd control/i, 'Los ángulos de dive aliados quedan neutralizados por control de masas directo rival'],
  [/Allied lethal dive burst is negated by enemy ally rescue cooldowns/i, 'La ráfaga de dive aliada puede ser mitigada por herramientas de rescate rival'],
  [/Allied melee divers are kept outside lethal range by enemy displacement peel/i, 'Los iniciadores de dive quedan fuera de rango letal gracias al desenganche rival'],
  [/Allied dive burst is absorbed and intercepted by enemy defensive walls/i, 'La ráfaga tras el dive es interceptada por muros defensivos enemigos'],
  [/Allied dive is outplayed by target carry's built-in defensive tools/i, 'El dive pierde eficacia frente a las herramientas defensivas propias del carry objetivo'],
  [/Allied dive threats command high lethal reach onto poorly-protected enemy backline carries/i, 'Los perfiles de dive aliados alcanzan con facilidad a una retaguardia rival desprotegida'],
  [/Allied durable frontline establishes front-to-back superiority against enemy team lacking tank-shred/i, 'La primera línea resistente impone peleas front-to-back frente a un rival con poco daño sostenido anti-tanques'],
  [/Allied long-range formation is vulnerable to rapid enemy gap-close and flanking initiates/i, 'La formación de largo alcance queda expuesta a cierres de brecha rápidos e iniciaciones por flanco'],
  [/Allied poke attrition is absorbed by enemy defensive projectile wall/i, 'El desgaste de proyectiles a distancia es absorbido por muros defensivos rivales'],
  [/Allied poke attrition is mitigated by sustained enemy healing layers/i, 'El desgaste de poke pierde efecto frente a las capas de curación sostenida del rival'],
  [/Superior combat range and poke controls river entrances without taking return damage/i, 'La ventaja de alcance y poke controla accesos de río sin conceder intercambios de vuelta'],
  [/Enemy composition completely lacks ranged backline carry DPS, allowing allied formation to control river tether and kite out forward advances/i, 'El rival carece de daño sostenido a distancia en retaguardia, facilitando el control de espacio y kiting aliado'],
  [/Allied area denial controls neutral objective entrances and forces enemy choke pathing/i, 'El control de zona en área domina accesos de objetivos neutrales y condiciona el paso rival'],
  [/Allied defensive boundaries punish aggressive enemy dash pathing/i, 'Las barreras defensivas aliadas castigan las trayectorias de desplazamiento agresivas rivales'],
  [/Allied battlemage provides sustained combat presence and attrition superiority in tight objective fights/i, 'La presencia sostenida de corto-medio alcance aporta superioridad en peleas prolongadas de objetivos'],
  [/Allied 1v1 split push is contested and neutralized by enemy matched duelist in the sidelane/i, 'El empuje dividido 1v1 aliado encuentra respuesta directa en un duelista rival en banda lateral'],
  [/Allied split push is punished by decisive 5v4 enemy teamfight collapse onto vulnerable 4-man core/i, 'El empuje lateral puede ser castigado por un colapso 5v4 del rival sobre el núcleo central'],
  [/Allied composition exerts decisive uncontested side-lane pressure while 4-man core safely holds mid lane/i, 'La composición ejerce presión lateral sin respuesta clara mientras el núcleo de 4 sostiene la calle central'],
  [/Allied AoE wombo combo execution is disrupted by enemy disengage tools/i, 'La ejecución de combos en área aliados puede ser cortada por herramientas de desenganche rival'],
  [/Allied wombo initiation entry is grounded by enemy anti-dash zone/i, 'La entrada del combo en área aliado queda frenada por zonas anti-dash rivales'],
  [/Devastating AoE knockup chains into synchronized burst follow-up in 5v5 teamfights/i, 'Las cadenas de derribo aéreo en área habilitan seguimiento explosivo sincronizado en 5v5'],
  [/Allied protect-the-carry system is vulnerable to unpeelable enemy suppression and isolation/i, 'El sistema de protección al carry es vulnerable a supresión o aislamiento directo enemigo'],
  [/Allied hypercarry is preserved by dedicated protective layers to output decisive sustained damage/i, 'Las capas defensivas dedicadas protegen al carry principal para sostener su daño en pelea grupal'],
  [/Allied enchanter-carry pairing scales reliably in prolonged teamfights/i, 'La dupla de encantador y tirador escala con solidez en combates grupales prolongados'],
  [/Allied forward dash initiation faces conditional interruption by enemy anti-dash zone/i, 'La iniciación con desplazamiento frontal queda condicionada por la ventana activa de la zona anti-dash rival'],
  [/Allied dive entry is conditionally constrained by enemy anti-dash perimeter/i, 'La entrada en dive sobre la retaguardia queda condicionada al enfriamiento y perímetro anti-dash rival'],
  [/Allied frontline durability is pressured by enemy sustained late-game DPS/i, 'La durabilidad de la primera línea recibe presión creciente conforme el daño sostenido rival escala en juego tardío'],
  [/Allied frontline resists early-to-mid burst while enemy sustained scaling ramps up/i, 'La primera línea resiste con solvencia el tramo temprano y medio mientras el escalado rival completa penetración'],
  [/Allied frontline durability is negated by enemy sustained percentage \/ true damage shred/i, 'La durabilidad de la primera línea aliada queda neutralizada por daño sostenido porcentual y verdadero del rival'],
  [/Allied frontline durability is compromised by enemy sustained true damage shred/i, 'La durabilidad de la primera línea aliada se ve comprometida por daño verdadero sostenido rival'],
  [/Allied frontline durability is compromised by enemy percentage-health damage/i, 'La durabilidad de la primera línea aliada queda comprometida por daño porcentual de vida máxima rival'],
  [/Allied frontline durability is compromised by enemy sustained shred/i, 'La durabilidad de la primera línea aliada se ve comprometida por reducción de resistencias y daño sostenido rival'],
];

function localizeStrategicConsequenceEs(text: string): string {
  if (!text) return text;
  for (const [pattern, esText] of STRATEGIC_TEXT_ES_MAP) {
    if (pattern.test(text)) return esText;
  }
  const multiWombo = text.match(/^Multiple layered AoE setups overwhelm single-target disengage and still connect onto (.+)$/i);
  if (multiWombo) {
    return `Múltiples iniciaciones en área superan el desenganche puntual rival para conectar sobre ${multiWombo[1]}`;
  }
  const mixedDmg = text.match(/^Allied combined physical\/magic damage distribution \(([^)]+)\) prevents enemy frontliners from optimizing against a single resistance type$/i);
  if (mixedDmg) {
    const cleanPair = mixedDmg[1].replace(/\bphysical\b/gi, 'físico').replace(/\bmagic\b/gi, 'mágico');
    return `La combinación de daño físico y mágico (${cleanPair}) impide que el rival optimice una sola resistencia defensiva`;
  }
  if (/^Allied\b|^Enemy\b/i.test(text)) {
    return text
      .replace(/\bAllied\b/gi, 'La alineación aliada')
      .replace(/\bEnemy\b/gi, 'El equipo rival')
      .replace(/\bfrontline durability\b/gi, 'durabilidad frontal')
      .replace(/\bis negated by\b/gi, 'queda neutralizada por')
      .replace(/\bis compromised by\b/gi, 'se ve comprometida por')
      .replace(/\bsustained true damage shred\b/gi, 'daño verdadero sostenido')
      .replace(/\bpercentage-health damage\b/gi, 'daño porcentual de vida')
      .replace(/\bsustained shred\b/gi, 'reducción sostenida')
      .replace(/\bteam\b/gi, 'equipo')
      .replace(/\bformation\b/gi, 'formación');
  }
  return text;
}


// -----------------------------------------------------------------------------
// HELPERS COMPARTIDOS (módulo único: composición y evaluador usan la misma definición)
// -----------------------------------------------------------------------------

const hardCcUltCache = new Map<string, boolean>();
/** true si el ultimate (R) del campeón aplica control duro según su modelo de habilidades. */
export function hasHardCcUlt(id: string): boolean {
  const k = id.toLowerCase();
  const hit = hardCcUltCache.get(k);
  if (hit !== undefined) return hit;
  const v = getAbilityModels(id).some(m => m.key === 'R' && m.hardCc.length > 0);
  hardCcUltCache.set(k, v);
  return v;
}

/** Melee en peleas de equipo (usa el perfil de ataque cuando existe). */
export function isMeleeTfOf(_id: string, cap: ChampionCapabilities): boolean {
  return cap.attackProfile ? cap.attackProfile.isMeleeTeamfight : cap.isMelee;
}

// -----------------------------------------------------------------------------
// CARRY PROTECTION: cobertura por amenaza concreta
// -----------------------------------------------------------------------------

export interface CarryThreatCoverage {
  id: 'DIVE' | 'LOCKDOWN';
  /** Enemigos reveladas que generan la amenaza. */
  enemies: string[];
  /** Aliados que cubren (distintos del carry). */
  coveredBy: string[];
  tools: string[];
  /** 0..1: fracción de la amenaza cubierta por las herramientas concretas disponibles. */
  coveredFraction: number;
}

export interface CarryProtectionAssessment {
  threats: CarryThreatCoverage[];
  /** Aliados que cubren al menos una amenaza. */
  coverers: string[];
  /** Fracción media de cobertura (0..1) o null si no hay amenazas reveladas (desconocido, no "cubierto"). */
  coverage: number | null;
}

/**
 * Protección del carry medida contra las amenazas REALES del rival revelado, con herramientas concretas:
 *  - DIVE (melee con dash/blink no tanque): una zona anti-dash cubre todas; control duro o desenganche cubre
 *    un diver por herramienta; el rescate aliado cubre un diver; un melee sin alcance no cubre si hay varios divers.
 *  - LOCKDOWN (gancho, supresión, destierro): lo cubren el muro de proyectiles, el rescate aliado, el control duro
 *    de un aliado a distancia, o el propio carry (escudo de hechizo, invulnerabilidad, intangibilidad, blink).
 * Una herramienta que cubre una amenaza ya cubierta por otro aliado NO suma (redundancia). Sin amenazas
 * reveladas devuelve coverage=null: no se asume protección ni desprotección.
 */
export function assessCarryProtection(
  hyper: EvaluatedParticipant,
  allySquad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[]
): CarryProtectionAssessment {
  const divers = enemySquad.filter(b => b.cap.isMelee && (b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks) && !b.cap.utility.inflatedResistancesTank);
  const lockers = enemySquad.filter(b => b.cap.crowdControl.hasHook || b.cap.crowdControl.hasSuppression || b.cap.crowdControl.hasBanishToRealm);
  const allies = allySquad.filter(p => p !== hyper);
  const threats: CarryThreatCoverage[] = [];

  const isAllyProtectionProvider = (p: EvaluatedParticipant): boolean => {
    const isPrimaryCarry = Boolean(
      p.cap.offensive?.isOnHitHypercarry ||
      (!p.cap.isMelee && p.cap.offensive?.isAutoAttackReliant && p.cap.attackRange >= 525 && !p.cap.utility?.hasEnchanterSteroid)
    );
    if (isPrimaryCarry) return false;
    if (p.cap.isMelee && !p.cap.utility?.inflatedResistancesTank && !p.cap.utility?.hasEnchanterSteroid && !p.cap.defensive?.hasAllyRescue) {
      return false;
    }
    return true;
  };

  if (divers.length) {
    const zone = allies.filter(p => p.cap.crowdControl.createsAntiDashZone);
    const hard = allies.filter(p =>
      !p.cap.crowdControl.createsAntiDashZone &&
      isAllyProtectionProvider(p) &&
      (p.cap.crowdControl.hasDisengagePeel || p.cap.crowdControl.hasPointAndClickCC || p.cap.crowdControl.hasSuppression || p.cap.defensive.hasAllyRescue) &&
      (divers.length <= 1 || !p.cap.isMelee)
    );
    const selfCover = hyper.cap.defensive.hasSpellShield || hyper.cap.defensive.hasInvulnerability || hyper.cap.defensive.hasUntargetability;
    const coverCount = zone.length ? divers.length : Math.min(divers.length, hard.length + (selfCover ? 1 : 0));
    const coveredBy = (zone.length ? zone : hard).map(p => p.championId);
    const tools = [...new Set([...zone.map(() => 'createsAntiDashZone'), ...hard.map(p => p.cap.defensive.hasAllyRescue ? 'hasAllyRescue' : p.cap.crowdControl.hasDisengagePeel ? 'hasDisengagePeel' : 'hardCC')])];
    threats.push({ id: 'DIVE', enemies: divers.map(d => d.championId), coveredBy, tools, coveredFraction: divers.length ? Math.min(1, coverCount / divers.length) : 0 });
  }

  if (lockers.length) {
    const selfCover = hyper.cap.defensive.hasSpellShield || hyper.cap.defensive.hasInvulnerability || hyper.cap.defensive.hasUntargetability || hyper.cap.mobility.hasBlinks;
    const cov = allies.filter(p =>
      isAllyProtectionProvider(p) && (
        p.cap.defensive.hasProjectileWall || p.cap.defensive.hasAllyRescue ||
        (!p.cap.isMelee && (p.cap.crowdControl.hasPointAndClickCC || p.cap.crowdControl.hasSuppression))
      )
    );
    const covered = selfCover ? 1 : cov.length ? Math.min(1, cov.length / lockers.length) : 0;
    threats.push({
      id: 'LOCKDOWN', enemies: lockers.map(d => d.championId),
      coveredBy: cov.map(p => p.championId),
      tools: [...new Set(cov.map(p => p.cap.defensive.hasProjectileWall ? 'hasProjectileWall' : p.cap.defensive.hasAllyRescue ? 'hasAllyRescue' : 'rangedHardCC'))],
      coveredFraction: covered,
    });
  }

  const coverers = [...new Set(threats.flatMap(t => t.coveredFraction > 0 ? t.coveredBy : []))];
  const coverage = threats.length ? threats.reduce((sum, t) => sum + t.coveredFraction, 0) / threats.length : null;
  return { threats, coverers, coverage };
}

// -----------------------------------------------------------------------------
// MECHANICAL COMPOSITION LEDGER
// -----------------------------------------------------------------------------

export interface MechanicalCompositionEvent {
  mechanicalEventId: string;
  category: LedgerCategory;
  sourceChampions: string[];
  sourceMechanics: string[];
  targetChampions: string[];
  targetMechanics: string[];
  context: {
    formationContext: string;
  };
  counterplay: {
    available: boolean;
    mechanics: string[];
  };
  immediateConsequence: string;
  strategicConsequence: string;
  netShift: number;
  accepted?: boolean;
  rejectionReason?: string;
}

export class CompositionLedger {
  private events: MechanicalCompositionEvent[] = [];
  private registeredEventIds: Set<string> = new Set();

  public record(event: MechanicalCompositionEvent): boolean {
    if (this.registeredEventIds.has(event.mechanicalEventId)) {
      this.events.push({
        ...event,
        accepted: false,
        rejectionReason: `Duplicate mechanicalEventId: '${event.mechanicalEventId}' already contributed quantitatively`
      });
      return false;
    }

    this.registeredEventIds.add(event.mechanicalEventId);
    this.events.push({
      ...event,
      accepted: true
    });
    return true;
  }

  public getEvents(): readonly MechanicalCompositionEvent[] {
    return this.events;
  }

  public getAcceptedEvents(): MechanicalCompositionEvent[] {
    return this.events.filter(e => e.accepted);
  }

  /** Suma bruta (anterior): cada evento aceptado cuenta completo. Se conserva solo para comparar y para pruebas. */
  public calculateRawShift(): number {
    return this.getAcceptedEvents().reduce((sum, e) => sum + e.netShift, 0);
  }

  /**
   * Contribución estratégica MARGINAL de cada evento aceptado.
   *
   * Un evento no aporta por existir sino por la ventaja que añade a las ya contabilizadas. Cada evento
   * toca "átomos" de ventaja = (categoría estratégica × campeón involucrado). Los eventos se procesan de
   * mayor a menor magnitud (las decisivas primero, determinista por id) y cada uno aporta solo la fracción
   * de sus átomos que ninguno anterior (del mismo signo) había cubierto:
   *   efectivo = netShift × (átomos nuevos / átomos totales)
   * Así, varias facetas de la misma herramienta contra la misma amenaza (interrumpe dash, resetea dash,
   * frena la entrada) y varios campeones que resuelven el mismo problema no se suman como ventajas distintas,
   * mientras que una ventaja sobre una amenaza o dimensión nueva sí cuenta completa. Sin constantes arbitrarias.
   */
  public getEffectiveShifts(): Map<MechanicalCompositionEvent, number> {
    const out = new Map<MechanicalCompositionEvent, number>();
    const covered = { pos: new Set<string>(), neg: new Set<string>() };
    const events = this.getAcceptedEvents()
      .filter(e => e.netShift !== 0)
      .sort((a, b) => Math.abs(b.netShift) - Math.abs(a.netShift) || a.mechanicalEventId.localeCompare(b.mechanicalEventId));
    for (const e of events) {
      const pool = e.netShift > 0 ? covered.pos : covered.neg;
      const champs = [...new Set([...e.sourceChampions, ...e.targetChampions])];
      const atoms = champs.length ? champs.map(c => `${e.category}|${c}`) : [`${e.category}|SELF`];
      // Prevent one anti-dash zone ability from harvesting full credit twice across ENGAGE_DISENGAGE & BACKLINE_ACCESS_PROTECTION against the same champion
      if (e.sourceMechanics.includes('createsAntiDashZone')) {
        for (const s of e.sourceChampions) {
          for (const t of e.targetChampions) {
            atoms.push(`MECH_ANTI_DASH|${s}|${t}`);
          }
        }
      }
      const fresh = atoms.filter(a => !pool.has(a));
      atoms.forEach(a => pool.add(a));
      out.set(e, e.netShift * (fresh.length / atoms.length));
    }
    return out;
  }

  public calculateTotalShift(): number {
    let t = 0;
    for (const v of this.getEffectiveShifts().values()) t += v;
    return t;
  }

  public getAdvantages(): string[] {
    const list: string[] = [];
    for (const e of this.getAcceptedEvents()) {
      if (e.netShift > 0 && e.strategicConsequence && !list.includes(e.strategicConsequence)) {
        list.push(e.strategicConsequence);
      }
    }
    return list;
  }

  public getDisadvantages(): string[] {
    const list: string[] = [];
    for (const e of this.getAcceptedEvents()) {
      if (e.netShift < 0 && e.strategicConsequence && !list.includes(e.strategicConsequence)) {
        list.push(e.strategicConsequence);
      }
    }
    return list;
  }
}

/**
 * Unifica los desplazamientos efectivos entre ambos ledgers direccionales (AB y BA)
 * compartiendo un único conjunto `covered` (`pos`/`neg`) y preservando simetría estricta:
 * Comp(A, B) + Comp(B, A) === 100 y Comp(A, A) === 50.
 * Impide que una misma mecánica (ej. zona anti-dash) se acredite simultáneamente como
 * penalización en ledgerAB y como protección en ledgerBA sobre los mismos campeones.
 */
function combineLedgersEffectiveShifts(
  ledgerAB: CompositionLedger,
  ledgerBA: CompositionLedger
): {
  effAB: Map<MechanicalCompositionEvent, number>;
  effBA: Map<MechanicalCompositionEvent, number>;
  totalAB: number;
  totalBA: number;
} {
  type Item = {
    e: MechanicalCompositionEvent;
    dir: 1 | -1;
    signedShift: number;
    atoms: string[];
  };

  const buildAtoms = (e: MechanicalCompositionEvent): string[] => {
    const champs = [...new Set([...e.sourceChampions, ...e.targetChampions])];
    const atoms = champs.length ? champs.map(c => `${e.category}|${c}`) : [`${e.category}|SELF`];
    if (e.sourceMechanics.includes('createsAntiDashZone')) {
      for (const s of e.sourceChampions) {
        for (const t of e.targetChampions) {
          atoms.push(`MECH_ANTI_DASH|${s}|${t}`);
        }
      }
    }
    return atoms;
  };

  const items: Item[] = [
    ...ledgerAB.getAcceptedEvents()
      .filter(e => e.netShift !== 0)
      .map(e => ({ e, dir: 1 as const, signedShift: e.netShift, atoms: buildAtoms(e) })),
    ...ledgerBA.getAcceptedEvents()
      .filter(e => e.netShift !== 0)
      .map(e => ({ e, dir: -1 as const, signedShift: -e.netShift, atoms: buildAtoms(e) })),
  ];

  // Orden estrictamente invariante al intercambio A <-> B (no depende de `dir` salvo empate imposible con mismo id+signo)
  items.sort((a, b) =>
    Math.abs(b.signedShift) - Math.abs(a.signedShift) ||
    a.e.mechanicalEventId.localeCompare(b.e.mechanicalEventId) ||
    a.e.category.localeCompare(b.e.category)
  );

  const covered = { pos: new Set<string>(), neg: new Set<string>() };
  const effAB = new Map<MechanicalCompositionEvent, number>();
  const effBA = new Map<MechanicalCompositionEvent, number>();
  let totalAB = 0;
  let totalBA = 0;

  for (const item of items) {
    const pool = item.signedShift > 0 ? covered.pos : covered.neg;
    const freshCount = item.atoms.filter(a => !pool.has(a)).length;
    item.atoms.forEach(a => pool.add(a));
    const effSigned = item.signedShift * (freshCount / item.atoms.length);
    if (item.dir === 1) {
      effAB.set(item.e, effSigned);
      totalAB += effSigned;
    } else {
      const ownSigned = -effSigned;
      effBA.set(item.e, ownSigned);
      totalBA += ownSigned;
    }
  }

  return { effAB, effBA, totalAB, totalBA };
}

// -----------------------------------------------------------------------------
// PARTICIPANT ANALYSIS HELPERS
// -----------------------------------------------------------------------------

/** Rol efectivo para las reglas: un pick con rol sin confirmar NO tiene rol (solo capacidades), para no filtrar información oculta. */
export type ParticipantRole = Role | 'UNKNOWN';

export interface EvaluatedParticipant {
  championId: string;
  role: ParticipantRole;
  roleConfirmed: boolean;
  cap: ChampionCapabilities;
  prof: ChampionLaneProfile;
  damageType: DamageType;
  tags: string[];
}

export function evaluateParticipants(team: TeamCompositionParticipant[]): EvaluatedParticipant[] {
  return team.map(p => {
    const cap = getChampionCapabilities(p.championId);
    const prof = getChampionLaneProfile(p.championId);
    const damageType = deriveChampionDamageType(p.championId, cap);
    const champ = OFFICIAL_173_CHAMPIONS.find(c => normalizeId(c.id) === normalizeId(p.championId));
    const tags = champ?.tags || [];

    return {
      championId: p.championId,
      role: p.roleConfirmed === false ? 'UNKNOWN' : p.role,
      roleConfirmed: p.roleConfirmed !== false,
      cap,
      prof,
      damageType,
      tags
    };
  });
}

/**
 * Extracts a TeamSystemProfile strictly as a descriptive data container.
 */
export function extractTeamSystemProfile(team: TeamCompositionParticipant[]): TeamSystemProfile {
  const capabilities = new Map<string, ChampionCapabilities>();
  const laneProfiles = new Map<string, ChampionLaneProfile>();

  for (const p of team) {
    capabilities.set(p.championId, getChampionCapabilities(p.championId));
    laneProfiles.set(p.championId, getChampionLaneProfile(p.championId));
  }

  return {
    participants: team,
    capabilities,
    laneProfiles,
    initiators: [],
    peelDisengageTools: [],
    flankDivers: [],
    frontlineAnchors: [],
    sustainedShredders: [],
    artilleryPokers: [],
    sideLaneDuelists: [],
    hypercarries: [],
    womboSetups: [],
    womboConsumers: []
  };
}

/**
 * Helper to identify committed 1v1 split pushers.
 * A champion only commits to split push if:
 * 1) They possess superior 1v1 mechanical dueling tools (true damage, % max HP, resistance steal, wall stuns, on-hit hypercarry)
 * 2) The 4-man allied squad possesses sufficient range / AoE tools to stall neutral waves
 */
function findCommittedSplitPushers(
  allySquad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[]
): Map<string, { duelist: EvaluatedParticipant; waveclearStaller: EvaluatedParticipant }> {
  const result = new Map<string, { duelist: EvaluatedParticipant; waveclearStaller: EvaluatedParticipant }>();

  // Only solo laners (TOP / MID) can commit to 1v1 sidelane split push
  const soloDuelists = allySquad.filter(a => {
    if (a.role !== 'TOP' && a.role !== 'MID') return false;
    return isGeneralizedSplitPusher(a.championId);
  });

  const duelistScore = (p: EvaluatedParticipant) => {
    let score = 0;
    if (p.prof?.sideLanePressure === 'VERY_HIGH') score += 3;
    if (p.cap.offensive.hasTrueDamage) score += 2;
    if (p.cap.offensive.hasPercentMaxHp) score += 2;
    if (p.cap.defensive.hasBasicAttackImmunity) score += 2;
    if (p.cap.defensive.hasDeathPrevention) score += 2;
    if (p.cap.utility.createsTerrain) score += 1;
    if (p.cap.offensive.hasResistanceSteal) score += 1;
    if (p.cap.offensive.isOnHitHypercarry) score += 1;
    if (p.cap.defensive.hasUntargetability || p.cap.defensive.hasInvulnerability) score += 1;
    if (p.cap.crowdControl.hasPointAndClickCC || p.cap.crowdControl.hasWallStun) score += 1;
    return score;
  };

  soloDuelists.sort((x, y) => duelistScore(y) - duelistScore(x));

  if (soloDuelists.length > 0) {
    const primary = soloDuelists[0];
    const allied4Man = allySquad.filter(p => p !== primary);
    const waveclearStallers = allied4Man
      .slice()
      .sort((x, y) => {
        const xScore = (!x.cap.isMelee && x.cap.attackRange >= 500 ? 4 : 1) + (x.cap.crowdControl.hasDisengagePeel ? 3 : 0) + (x.cap.offensive.hasAOEInitiation ? 2 : 0);
        const yScore = (!y.cap.isMelee && y.cap.attackRange >= 500 ? 4 : 1) + (y.cap.crowdControl.hasDisengagePeel ? 3 : 0) + (y.cap.offensive.hasAOEInitiation ? 2 : 0);
        return yScore - xScore;
      });
    const waveclearStaller = waveclearStallers.find(p => (
      (!p.cap.isMelee && p.cap.attackRange >= 500) ||
      p.cap.crowdControl.hasDisengagePeel ||
      p.cap.offensive.hasAOEInitiation
    )) || waveclearStallers[0];

    if (waveclearStaller) {
      result.set(primary.championId, { duelist: primary, waveclearStaller });
    }
  }

  return result;
}

// -----------------------------------------------------------------------------
// DIRECTIONAL ADVANTAGE EVALUATION (Strictly Causal Mechanics -> Score)
// -----------------------------------------------------------------------------

const COMP_BOARD_CACHE_LIMIT = 2000;
const compDraftBoardCache = new Map<string, DraftBoardIR>();
const compParticipantBoardCache = new Map<string, DraftBoardIR>();

export function clearCompositionBoardCache(): void {
  compDraftBoardCache.clear();
  compParticipantBoardCache.clear();
}

const BOARD_SLOTS_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

function buildSyntheticSlots(team: TeamCompositionParticipant[]): DraftSlot[] {
  const sorted = [...team].sort((a, b) =>
    (ROLE_CANONICAL_ORDER[a.role] ?? 5) - (ROLE_CANONICAL_ORDER[b.role] ?? 5) ||
    normalizeId(a.championId).localeCompare(normalizeId(b.championId))
  );
  const slots: Array<DraftSlot | null> = BOARD_SLOTS_ROLES.map(() => null);
  const overflow: DraftSlot[] = [];

  for (const p of sorted) {
    const slotObj: DraftSlot = {
      championId: p.championId,
      role: p.role,
      isAssigned: p.roleConfirmed !== false,
    };
    const preferredIdx = BOARD_SLOTS_ROLES.indexOf(p.role);
    if (preferredIdx >= 0 && slots[preferredIdx] === null) {
      slots[preferredIdx] = slotObj;
    } else {
      const firstEmpty = slots.indexOf(null);
      if (firstEmpty >= 0) slots[firstEmpty] = slotObj;
      else overflow.push(slotObj);
    }
  }

  return [
    ...slots.map((s, idx) => s ?? { championId: null, role: BOARD_SLOTS_ROLES[idx], isAssigned: false }),
    ...overflow,
  ];
}

function teamParticipantCacheKey(team: TeamCompositionParticipant[]): string {
  return [...team]
    .map(p => `${normalizeId(p.championId)}@${p.role}${p.roleConfirmed === false ? '?' : ''}`)
    .sort()
    .join(',');
}

function getCachedDraftBoardIR(draft: DraftState): DraftBoardIR {
  const key = `${draftKey(draft)}@${draft.turnIndex ?? 0}@${draft.playerSide || 'BLUE'}`;
  const hit = compDraftBoardCache.get(key);
  if (hit) return hit;
  const compiled = compileDraftBoardIR(draft);
  if (compDraftBoardCache.size >= COMP_BOARD_CACHE_LIMIT) compDraftBoardCache.clear();
  compDraftBoardCache.set(key, compiled);
  return compiled;
}

function resolveBoardIRForComposition(input: CompositionMatchupInput): { boardIR: DraftBoardIR; allySide: Side } {
  if (input.boardIR) {
    const allySide: Side = input.allySide || input.boardIR.playerSide || 'BLUE';
    return { boardIR: input.boardIR, allySide };
  }
  if (input.draft) {
    const allySide: Side = input.allySide || input.draft.playerSide || 'BLUE';
    return { boardIR: getCachedDraftBoardIR(input.draft), allySide };
  }
  const allySide: Side = input.allySide || 'BLUE';
  const blueTeam = allySide === 'BLUE' ? input.allyTeam : input.enemyTeam;
  const redTeam = allySide === 'BLUE' ? input.enemyTeam : input.allyTeam;
  const key = `${allySide}|${teamParticipantCacheKey(blueTeam)}|${teamParticipantCacheKey(redTeam)}`;
  const hit = compParticipantBoardCache.get(key);
  if (hit) return { boardIR: hit, allySide };

  const isFiveVFive = blueTeam.length >= 5 && redTeam.length >= 5;
  const syntheticDraft: DraftState = {
    bluePicks: buildSyntheticSlots(blueTeam),
    redPicks: buildSyntheticSlots(redTeam),
    blueBans: [],
    redBans: [],
    turnIndex: isFiveVFive ? 20 : Math.min(19, 6 + blueTeam.length + redTeam.length),
    playerSide: allySide,
  };
  const compiled = compileDraftBoardIR(syntheticDraft);
  if (compParticipantBoardCache.size >= COMP_BOARD_CACHE_LIMIT) compParticipantBoardCache.clear();
  compParticipantBoardCache.set(key, compiled);
  return { boardIR: compiled, allySide };
}

export function evaluateDirectionalCompositionAdvantage(
  allySquad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[],
  ledger: CompositionLedger,
  boardIR?: DraftBoardIR,
  allySide?: Side,
  smoothRescueProvider?: boolean
): void {
  if (allySquad.length === 0 || enemySquad.length === 0) {
    return;
  }

  const allyCommittedSplitPushers = findCommittedSplitPushers(allySquad, enemySquad);
  const enemyCommittedSplitPushers = findCommittedSplitPushers(enemySquad, allySquad);

  // Identify candidate enemy target squishies / carries
  const enemySquishies = enemySquad.filter(b => b.cap.utility.lowMobilitySquishy || (!b.cap.isMelee && !b.cap.utility.inflatedResistancesTank));
  const primaryEnemyCarry = enemySquishies[0] || enemySquad[0];

  // Cobertura de rescate del defensor: una herramienta de rescate de aliado (hasAllyRescue) en un compañero distinto del
  // objetivo cancela parte de la amenaza de iniciación/pick sobre ese objetivo. Cada rescate cubre una iniciación
  // (proporción rescates / iniciadores), con tope < 1 porque el rescate es una habilidad con enfriamiento y puede evitarse.
  const targetRescuers = enemySquad.filter(b => b.championId !== primaryEnemyCarry.championId && b.cap.defensive.hasAllyRescue).length;
  const initiatorCount = Math.max(
    1,
    allySquad.filter(p => p.cap.crowdControl.hasHook || (p.cap.isMelee && p.cap.mobility.dashIntensity === 'HIGH')).length
  );
  const rescueRatio = targetRescuers / initiatorCount;
  const rescueMitigation = smoothRescueProvider
    ? 0.75 * (rescueRatio / (rescueRatio + 1))
    : Math.min(0.75, rescueRatio);
  const mitigateInitiation = (shift: number): number => Math.round(shift * (1 - rescueMitigation) * 100) / 100;

  const allySquishies = allySquad.filter(a => a.cap.utility.lowMobilitySquishy || (!a.cap.isMelee && !a.cap.utility.inflatedResistancesTank));
  const primaryAllyCarry = allySquishies[0] || allySquad[0];

  const ctx: DirectionalCtx = {
    allySquad,
    enemySquad,
    ledger,
    allyCommittedSplitPushers,
    enemyCommittedSplitPushers,
    enemySquishies,
    primaryEnemyCarry,
    mitigateInitiation,
    allySquishies,
    primaryAllyCarry,
    antiDashCredits: new Map<string, number>(),
    boardIR,
    allySide,
    ...(smoothRescueProvider ? { smoothRescueProvider: true } : {}),
  };
  directionalSection1(ctx);
  directionalSection2(ctx);
  directionalSection3(ctx);
  directionalSection4(ctx);
  directionalSection5(ctx);
  directionalSection6(ctx);
  directionalSection7(ctx);
  directionalSection8(ctx);
}

/**
 * Analyzes role distribution and resource allocation for the composition.
 * Evaluates what functions are lost or gained when champions are deployed in unconventional roles,
 * what demands are placed on surrounding picks, and distinguishes coherent flex from structurally costly drafts.
 */
export function evaluateRoleAndResourceEconomy(allySquad: EvaluatedParticipant[]): RoleResourceEconomy {
  const unconventionalAssignments: RoleResourceEconomy['unconventionalAssignments'] = [];
  const missingCoreFunctions: string[] = [];

  const hasDeployableSustainedApc = (a: EvaluatedParticipant) => Boolean(
    !a.cap.isMelee &&
    a.cap.attackRange >= 500 &&
    a.cap.damageProfile.dealsMagic &&
    a.prof?.cooldownDependence === 'LOW' &&
    a.prof?.waveclear === 'VERY_HIGH' &&
    a.prof?.poke !== 'VERY_HIGH'
  );
  const hasRangedCarryDPS = allySquad.some(a =>
    !a.cap.isMelee &&
    a.cap.attackRange >= 500 &&
    (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry || hasDeployableSustainedApc(a))
  );
  const hasMagicDPS = allySquad.some(a => a.cap.damageProfile.dealsMagic && (a.cap.damageProfile.primaryStyle === 'MAGIC' || a.cap.damageProfile.primaryStyle === 'MIXED'));
  const hasPhysicalDPS = allySquad.some(a => a.cap.damageProfile.dealsPhysical && a.cap.damageProfile.primaryStyle === 'PHYSICAL');
  const hasFrontlineTank = allySquad.some(a => a.cap.utility.inflatedResistancesTank);
  const hasRangedWaveclear = allySquad.some(a => !a.cap.isMelee && a.cap.attackRange >= 500);

  for (const p of allySquad) {
    const prof = getChampionRoleProfile(p.championId);
    if (p.role === 'UNKNOWN') continue; // rol sin confirmar: no hay asignación que evaluar
    const isStandard = prof.plausibleRoles.includes(p.role);
    if (isStandard) continue;

    const lost: string[] = [];
    const gained: string[] = [];
    let resourceImpact = '';
    const demands: string[] = [];

    if (p.role === 'ADC') {
      if (hasDeployableSustainedApc(p)) {
        lost.push('DPS físico continuo de crítico/on-hit para derribo rápido de torres y castigo ante Resistencia Mágica');
        gained.push('Control sostenido de zona y DPS mágico continuo sobre objetivos neutros (Barón/Dragón)');
        resourceImpact = 'Asigna el rol de carry inferior a daño mágico sostenido de zona (prioridad de empuje, menor daño físico a estructuras).';
        demands.push('Requiere diversificación física en carril superior/jungla o penetración mágica temprana si el rival acumula RM');
      } else if (p.cap.isMelee || !p.cap.offensive.isAutoAttackReliant) {
        lost.push('Daño sostenido a distancia de retaguardia', 'Toma continua y rápida de objetivos estructurales (torres/Barón)');
        demands.push('Exige que carriles individuales o la jungla aporten daño físico sostenido y asedio a distancia');
      }
      if (p.cap.utility.inflatedResistancesTank || p.cap.defensive.hasPassiveShield) {
        gained.push('Alta supervivencia y aguante en fase de líneas', 'Ancla adicional de control de masas');
        resourceImpact = 'Oro y oleadas principales asignadas a escalado defensivo/utilidad en lugar de DPS de tirador';
      } else if (p.cap.damageProfile.primaryStyle === 'MAGIC') {
        gained.push('Ráfaga de ejecución mágica', 'Presión de daño mágico concentrado');
        resourceImpact = 'Oro enfocado en poder de habilidad directo';
      }
    } else if (p.role === 'JUNGLE') {
      if (!p.cap.offensive.hasAOEInitiation && p.cap.mobility.dashIntensity !== 'HIGH') {
        lost.push('Iniciación o control de emboscada incondicional');
      }
      if (!p.cap.utility.inflatedResistancesTank && p.cap.offensive.isAutoAttackReliant) {
        lost.push('Presencia de primera línea de bajo recurso para seguridad de objetivos neutrales');
        gained.push('Amenaza adicional de escaramuza y daño cuerpo a cuerpo desde la jungla');
        resourceImpact = 'Alta dependencia de campamentos y oro; quedar atrás priva al equipo de presencia frontal con Castigo';
        demands.push('Exige que las líneas aporten anclas frontales y prioridad temprana');
      }
    } else if (p.role === 'SUPPORT') {
      if (p.cap.utility.inflatedResistancesTank) {
        lost.push('Economía de oro y experiencia para completar maestrías y objetos defensivos mayores');
        gained.push('Herramientas base de iniciación y control sin gastar selección de carril solitario');
        resourceImpact = 'Opera bajo presupuesto de soporte; retrasa puntos de inflexión de durabilidad';
        demands.push('Exige que los carriles solitarios provean la totalidad del daño');
      } else if (!p.cap.utility.hasEnchanterSteroid && !p.cap.crowdControl.hasDisengagePeel) {
        lost.push('Capas dedicadas de pelado y esteroides para tiradores');
        gained.push('Presión ofensiva directa en línea de bot');
        demands.push('Exige ganar intercambios tempranos antes de ser superados por utilidad defensiva');
      }
    } else if (p.role === 'TOP') {
      if (!p.cap.utility.inflatedResistancesTank && !p.cap.isMelee) {
        lost.push('Ancla física o duelista resistente en carril lateral largo');
        gained.push('Presión de rango y empuje temprano en carril superior');
        resourceImpact = 'Asigna el carril superior a un perfil frágil a distancia.';
        demands.push('Exige compensar primera línea en JUNGLE o SUPPORT para no quedar expuestos en peleas 5v5');
      } else {
        lost.push('Perfil clásico de carril superior');
        gained.push('Utilidad o ángulo táctico alternativo en carril superior');
        resourceImpact = 'Reasigna recursos de carril lateral hacia sinergia de equipo.';
        demands.push('Requiere coordinar oleadas laterales y cobertura de jungla');
      }
    } else if (p.role === 'MID') {
      if (p.cap.utility.inflatedResistancesTank || !hasRangedWaveclear) {
        lost.push('Daño sostenido mágico o alcance medio para defender torre central');
        gained.push('Prioridad de escaramuzas tempranas o control frontal desde carril central');
        resourceImpact = 'Orienta el carril central hacia utilidad/iniciación en vez de carry escalador.';
        demands.push('Exige que TOP, JUNGLE o ADC aporten el volumen principal de daño mágico o waveclear');
      }
    }

    unconventionalAssignments.push({
      championId: p.championId,
      role: p.role,
      lostFunctions: lost,
      gainedFunctions: gained,
      resourceImpact,
      demandsOnOtherPositions: demands
    });
  }

  const isCompleteDraft = allySquad.length === 5;
  const openRoles = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].filter(r => !allySquad.some(a => a.role === r));

  if (!hasRangedCarryDPS) {
    if (isCompleteDraft || (!openRoles.includes('ADC') && !openRoles.includes('MID'))) {
      missingCoreFunctions.push('Daño sostenido a distancia de tirador');
    }
  }
  if (!hasFrontlineTank) {
    if (isCompleteDraft || (!openRoles.includes('TOP') && !openRoles.includes('SUPPORT') && !openRoles.includes('JUNGLE'))) {
      missingCoreFunctions.push('Ancla de mitigación y durabilidad frontal');
    }
  }
  if (!hasRangedWaveclear) {
    if (isCompleteDraft || (!openRoles.includes('MID') && !openRoles.includes('ADC'))) {
      missingCoreFunctions.push('Limpieza segura de oleadas y asedio a distancia');
    }
  }
  if (!hasMagicDPS) {
    if (isCompleteDraft || (!openRoles.includes('MID') && !openRoles.includes('JUNGLE') && !openRoles.includes('TOP'))) {
      missingCoreFunctions.push('Amenaza de daño mágico (vulnerabilidad a acumulación de armadura)');
    }
  }
  if (!hasPhysicalDPS) {
    if (isCompleteDraft || (!openRoles.includes('ADC') && !openRoles.includes('TOP') && !openRoles.includes('JUNGLE'))) {
      missingCoreFunctions.push('Amenaza de daño físico (vulnerabilidad a resistencia mágica)');
    }
  }

  let coherenceVerdict: RoleResourceEconomy['coherenceVerdict'] = 'STANDARD_DISTRIBUTION';
  let explanation = 'Distribución estándar de roles en todas las posiciones.';

  if (unconventionalAssignments.length > 0) {
    if (missingCoreFunctions.length === 0) {
      coherenceVerdict = 'COHERENT_COMPENSATION';
      explanation = isCompleteDraft
        ? `Asignación no convencional de posiciones (${unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}) estratégicamente coherente: las demás posiciones compensan adecuadamente todas las funciones críticas sin vacíos estructurales.`
        : `Asignación no convencional de posiciones (${unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}): fase temprana de draft con funciones esenciales aún disponibles en los roles abiertos.`;
    } else {
      coherenceVerdict = isCompleteDraft ? 'STRUCTURALLY_COSTLY' : 'COHERENT_COMPENSATION';
      explanation = isCompleteDraft
        ? `Asignación no convencional (${unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}) genera costos estructurales compuestos: la composición carece de ${missingCoreFunctions.join(' y ')}, forzando una ejecución de margen estrecho.`
        : `Asignación no convencional (${unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}): balance estructural pendiente de definir con los roles restantes (${openRoles.join(', ')}).`;
    }
  }

  return {
    unconventionalAssignments,
    coherenceVerdict,
    missingCoreFunctions,
    explanation
  };
}

// -----------------------------------------------------------------------------
// EVALUATE COMPOSITION VALUE (Strictly Symmetric Causal Engine)
// -----------------------------------------------------------------------------

const ROLE_CANONICAL_ORDER: Record<string, number> = { TOP: 0, JUNGLE: 1, MID: 2, ADC: 3, SUPPORT: 4, UNKNOWN: 5 };
const sortSquadCanonical = (squad: EvaluatedParticipant[]): EvaluatedParticipant[] =>
  [...squad].sort((a, b) =>
    (ROLE_CANONICAL_ORDER[a.role] ?? 5) - (ROLE_CANONICAL_ORDER[b.role] ?? 5) ||
    normalizeId(a.championId).localeCompare(normalizeId(b.championId))
  );

export function evaluateCompositionValue(input: CompositionMatchupInput): CompositionValueAnalysis {
  const allySquad = sortSquadCanonical(evaluateParticipants(input.allyTeam));
  const enemySquad = sortSquadCanonical(evaluateParticipants(input.enemyTeam));
  const { boardIR, allySide } = resolveBoardIRForComposition(input);
  const enemySide: Side = allySide === 'BLUE' ? 'RED' : 'BLUE';
  const allySideIR = allySide === 'BLUE' ? boardIR.blue : boardIR.red;
  const enemySideIR = enemySide === 'BLUE' ? boardIR.blue : boardIR.red;

  // Direction A -> B
  const ledgerAB = new CompositionLedger();
  evaluateDirectionalCompositionAdvantage(allySquad, enemySquad, ledgerAB, boardIR, allySide, input.smoothRescueProvider);

  // Evaluate Role and Resource Economy (symmetric; NO automatic positive bonus for unconventional roles)
  const offRoleCostByLedger = new Map<CompositionLedger, number>();
  const recordRoleEconomyPenalties = (
    own: EvaluatedParticipant[],
    opp: EvaluatedParticipant[],
    ledger: CompositionLedger,
    roleEconomy: RoleResourceEconomy
  ) => {
    const alreadyPenalizedDamageEconomy = ledger
      .getAcceptedEvents()
      .some(e => e.category === 'DAMAGE_PROFILE_RESISTANCE' && e.netShift < 0);
    if (roleEconomy.coherenceVerdict === 'STRUCTURALLY_COSTLY' && own.length === 5 && !alreadyPenalizedDamageEconomy) {
      ledger.record({
        mechanicalEventId: `UNCONVENTIONAL_ROLE_STRUCTURAL_DEFICIT_${roleEconomy.unconventionalAssignments.map(u => u.championId).join('_')}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: roleEconomy.unconventionalAssignments.map(u => u.championId),
        sourceMechanics: ['unconventionalRoleAllocation'],
        targetChampions: opp.map(b => b.championId).slice(0, 2),
        targetMechanics: ['roleDeficitExploitation'],
        context: { formationContext: 'Team composition structural allocation' },
        counterplay: { available: true, mechanics: ['Forzar peleas masivas de margen estrecho antes de que el rival explote la falta de rango'] },
        immediateConsequence: `Asignación no convencional (${roleEconomy.unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}) genera déficit de: ${roleEconomy.missingCoreFunctions.join(' y ')}`,
        strategicConsequence: roleEconomy.explanation,
        netShift: -3.0
      });
    } else if (own.length === 5 && !alreadyPenalizedDamageEconomy) {
      const hasPhysicalRangedCarry = own.some(a =>
        !a.cap.isMelee &&
        (a.cap.attackProfile?.teamfightRange ?? a.cap.attackRange) >= 500 &&
        a.cap.offensive.isAutoAttackReliant &&
        a.cap.damageProfile.dealsPhysical
      );
      const magicHeavyCount = own.filter(a => a.damageType === 'MAGIC' || a.damageType === 'MIXED').length;
      const adcParticipant = own.find(a => a.role === 'ADC');
      if (
        adcParticipant &&
        !hasPhysicalRangedCarry &&
        !adcParticipant.cap.offensive.isAutoAttackReliant &&
        !adcParticipant.cap.offensive.isOnHitHypercarry &&
        magicHeavyCount >= 3
      ) {
        const isDeployableObjectiveDps = Boolean(
          !adcParticipant.cap.isMelee &&
          adcParticipant.cap.attackRange >= 500 &&
          adcParticipant.prof?.cooldownDependence === 'LOW' &&
          adcParticipant.prof?.waveclear === 'VERY_HIGH' &&
          adcParticipant.prof?.poke !== 'VERY_HIGH'
        );
        ledger.record({
          mechanicalEventId: `BOT_CARRY_LACKS_SUSTAINED_PHYSICAL_DPS_${adcParticipant.championId}`,
          category: 'DAMAGE_PROFILE_RESISTANCE',
          sourceChampions: [adcParticipant.championId],
          sourceMechanics: ['missingSustainedPhysicalDPS'],
          targetChampions: opp.map(b => b.championId).slice(0, 2),
          targetMechanics: ['highMagicSkew'],
          context: { formationContext: '5v5 damage and objective DPS balance' },
          counterplay: { available: true, mechanics: ['Priorizar penetración mágica y aprovechar el DPS sostenido de zona en Barón/Dragón'] },
          immediateConsequence: isDeployableObjectiveDps
            ? `${adcParticipant.championId} aporta DPS mágico sostenido sobre zona y Barón, pero deja al equipo sin tirador físico de autoataques para asediar torres y castigar acumulación de RM`
            : `${adcParticipant.championId} en ADC sin otro tirador de ataques básicos deja a una alineación cargada de daño mágico sin DPS físico sostenido sobre objetivos y tanques`,
          strategicConsequence: isDeployableObjectiveDps
            ? `El equipo conserva DPS mágico sostenido en objetivos neutros, aunque sufre menor derribo físico a torres y alta dependencia frente a Resistencia Mágica`
            : `La alineación carece de tirador de daño sostenido y concentra daño mágico, facilitando mitigación rival`,
          netShift: isDeployableObjectiveDps ? -1.5 : -3.5
        });
      }
    }
    // Costo de rol: un campeón fuera de los roles donde se juega de verdad (según viabilidad de rol, que usa evidencia de
    // ladder Diamante 4+ cuando hay) debilita la composición aunque los counters aislados se vean bien.
    if (own.length === 5 && !input.disableRoleCost) {
      const ROLE_COST: Record<string, number> = input.smoothComposition
        ? { OFF_META_PLAYABLE: -2, STRUCTURALLY_COSTLY: -3.5, NON_VIABLE: -5 }
        : { OFF_META_PLAYABLE: -4, STRUCTURALLY_COSTLY: -6, NON_VIABLE: -8 };
      for (const p of own) {
        const tier = getRoleViabilityAssessment(p.championId, p.role as Role).tier;
        const cost = ROLE_COST[tier];
        if (!cost) continue;
        // Se suma fuera del ledger: el descuento marginal por "átomos" absorbería el costo cuando el pick ya tiene otros eventos.
        offRoleCostByLedger.set(ledger, (offRoleCostByLedger.get(ledger) ?? 0) + cost);
      }
    }
    // Zero-gold SUPPORT starvation: gold-reliant auto-attack carry placed in SUPPORT outside plausible roles without tankiness or enchanter steroid
    for (const p of own) {
      if (p.role !== 'SUPPORT') continue;
      const prof = getChampionRoleProfile(p.championId);
      if (prof.plausibleRoles.includes('SUPPORT')) continue;
      const hasLowIncomeRoleKit = Boolean(
        p.cap.utility.hasEnchanterSteroid ||
        p.cap.utility.inflatedResistancesTank
      );
      if (p.cap.offensive.isAutoAttackReliant && !hasLowIncomeRoleKit) {
        ledger.record({
          mechanicalEventId: `SUPPORT_RESOURCE_STARVATION_${p.championId}`,
          category: 'DAMAGE_PROFILE_RESISTANCE',
          sourceChampions: opp.map(b => b.championId).slice(0, 1).length ? opp.map(b => b.championId).slice(0, 1) : [p.championId],
          sourceMechanics: ['lowIncomeSupportBudget'],
          targetChampions: [p.championId],
          targetMechanics: ['goldReliantCarryInSupport'],
          context: { formationContext: 'Zero-income Support resource economy' },
          counterplay: { available: true, mechanics: ['Explotar ventaja temprana de línea y falta de utilidad defensiva de soporte'] },
          immediateConsequence: `${p.championId} en SUPPORT depende de oro de carry y carece de iniciación/utilidad defensiva de bajo ingreso`,
          strategicConsequence: `La posición de soporte sufre déficit estructural de economía y utilidad de equipo`,
          netShift: -3.0
        });
      }
    }
  };

  const roleEconomy = evaluateRoleAndResourceEconomy(allySquad);
  recordRoleEconomyPenalties(allySquad, enemySquad, ledgerAB, roleEconomy);

  // Direction B -> A
  const ledgerBA = new CompositionLedger();
  evaluateDirectionalCompositionAdvantage(enemySquad, allySquad, ledgerBA, boardIR, enemySide, input.smoothRescueProvider);

  const enemyRoleEconomy = evaluateRoleAndResourceEconomy(enemySquad);
  recordRoleEconomyPenalties(enemySquad, allySquad, ledgerBA, enemyRoleEconomy);

  // Systemic strategic layers (Win Condition Coherence, Temporal Curve, Jungle-Lane Coupling)
  // Applied symmetrically on both AB and BA so mirror === 50 and fwd + rev === 100.
  const applySystemicStrategicLayer = (
    own: EvaluatedParticipant[],
    opp: EvaluatedParticipant[],
    ledger: CompositionLedger
  ) => {
    if (own.length < 2) return;
    const wcSys = evaluateWinConditionSystem(own, opp, {
      boardIR,
      allySide: own === allySquad ? allySide : enemySide,
    });
    for (const s of wcSys.synergies.slice(0, 1)) {
      ledger.record({
        mechanicalEventId: s.id,
        category: 'WIN_CONDITION_EXECUTION',
        sourceChampions: s.champions.slice(0, 3),
        sourceMechanics: ['compatibleWinConditions'],
        targetChampions: opp.slice(0, 2).map(o => o.championId),
        targetMechanics: ['singleVectorPressure'],
        context: { formationContext: 'Multi-vector win condition coherence' },
        counterplay: { available: true, mechanics: ['Adaptar visión y control de ritmo para bloquear el vector principal'] },
        immediateConsequence: s.description,
        strategicConsequence: s.description,
        netShift: s.shift,
      });
    }
    for (const c of wcSys.conflicts.slice(0, 2)) {
      ledger.record({
        mechanicalEventId: c.id,
        category: c.id.startsWith('REDUNDANCY_') ? 'EXECUTION_REDUNDANCY' : 'WIN_CONDITION_EXECUTION',
        sourceChampions: c.champions.slice(0, 3),
        sourceMechanics: ['structuralTension'],
        targetChampions: opp.slice(0, 2).map(o => o.championId),
        targetMechanics: ['coherentStructure'],
        context: { formationContext: 'Composition execution coherence' },
        counterplay: { available: true, mechanics: ['Completar herramientas faltantes en los slots abiertos o forzar escaramuzas aisladas'] },
        immediateConsequence: c.description,
        strategicConsequence: c.description,
        netShift: c.shift,
      });
    }

    const temporal = evaluateTemporalComparison(own, opp);
    for (const t of temporal.events.slice(0, 1)) {
      ledger.record({
        mechanicalEventId: t.id,
        category: 'TEMPORAL_SCALING_TRANSITION',
        sourceChampions: t.champions.slice(0, 3),
        sourceMechanics: ['powerCurveAlignment'],
        targetChampions: opp.slice(0, 2).map(o => o.championId),
        targetMechanics: ['temporalWindow'],
        context: { formationContext: 'Early / Mid / Late power transition' },
        counterplay: { available: true, mechanics: ['Controlar objetivos neutrales antes del punto de inflexión rival'] },
        immediateConsequence: t.description,
        strategicConsequence: t.description,
        netShift: t.shift,
      });
    }

    const jgLane = analyzeJungleLaneDependencies(own, opp);
    for (const j of jgLane.events.slice(0, 1)) {
      ledger.record({
        mechanicalEventId: j.id,
        category: 'WAVE_OBJECTIVE_TEMPO',
        sourceChampions: j.champions.slice(0, 3),
        sourceMechanics: ['jungleLaneDependency'],
        targetChampions: opp.slice(0, 2).map(o => o.championId),
        targetMechanics: ['riverPriority'],
        context: { formationContext: 'Jungle–Lane priority, CC setup and river control' },
        counterplay: { available: true, mechanics: ['Proteger entradas de jungla y empatar rotación temprana en río'] },
        immediateConsequence: j.description,
        strategicConsequence: j.description,
        netShift: j.shift,
      });
    }

    const holistic = analyzeHolisticInteraction(own, opp, {
      boardIR,
      allySide: own === allySquad ? allySide : enemySide,
    });
    for (const he of holistic.events.slice(0, 2)) {
      ledger.record(he);
    }
  };

  if (enemySquad.length > 0) {
    applySystemicStrategicLayer(allySquad, enemySquad, ledgerAB);
    applySystemicStrategicLayer(enemySquad, allySquad, ledgerBA);
  }

  // Reconcile mutually exclusive opposing events
  const acceptedAB = ledgerAB.getAcceptedEvents();
  const acceptedBA = ledgerBA.getAcceptedEvents();

  for (const eb of acceptedBA) {
    if (eb.mechanicalEventId.startsWith('UNCONTESTED_1V1_SPLIT_PRESSURE_')) {
      const matchAB = acceptedAB.find(ea => ea.mechanicalEventId.startsWith('UNCONTESTED_1V1_SPLIT_PRESSURE_'));
      if (matchAB) {
        matchAB.netShift = 0;
        matchAB.rejectionReason = 'Sidelane split push neutralized by symmetric enemy sidelane pressure';
        eb.netShift = 0;
        eb.rejectionReason = 'Sidelane split push neutralized by symmetric enemy sidelane pressure';
      }
    }
  }

  // Calculate net directional shifts using unified symmetric cross-ledger deduplication
  const unifiedEff = combineLedgersEffectiveShifts(ledgerAB, ledgerBA);
  const shiftAB = unifiedEff.totalAB + (offRoleCostByLedger.get(ledgerAB) ?? 0);
  const shiftBA = unifiedEff.totalBA + (offRoleCostByLedger.get(ledgerBA) ?? 0);

  // Combined symmetric net shift
  let netCausalShift = (shiftAB - shiftBA) / 2.0;

  // Draft Completeness Context (anchored in DraftBoardIR):
  const knownPicks = allySideIR.filledCount;
  const unknownSlots = allySideIR.emptySlotCount;
  const knownEnemyPicks = enemySideIR.filledCount;
  const unknownEnemySlots = enemySideIR.emptySlotCount;
  const isDraftComplete = unknownSlots === 0 && unknownEnemySlots === 0;
  const totalKnown = knownPicks + knownEnemyPicks;
  const draftPhase: DraftPhase = totalKnown >= 10 ? 'COMPLETE' : totalKnown >= 8 ? 'LATE' : totalKnown >= 4 ? 'MID' : 'EARLY';

  const completenessInfo: DraftCompletenessInfo = {
    knownPicks,
    unknownSlots,
    knownEnemyPicks,
    unknownEnemySlots,
    draftPhase,
    isDraftComplete
  };

  // Scale net shift based on draft completeness:
  // In a partial draft (e.g. 1 pick vs 1 pick = 2/10), systemic team composition swings cannot be evaluated as if 10 champions were locked.
  if (totalKnown < 10) {
    const completenessFactor = Math.min(1.0, Math.max(0.25, totalKnown / 10));
    netCausalShift = netCausalShift * completenessFactor;
  }

  // Map to symmetric 0..100 scale
  const compositionValue = input.smoothComposition
    ? mapShiftToCompositionValueSmooth(netCausalShift)
    : mapShiftToCompositionValue(netCausalShift);

  let verdict: CompositionVerdict = 'NEUTRAL';
  if (compositionValue >= 68) verdict = 'EXTREMELY_FAVORED';
  else if (compositionValue >= 60) verdict = 'FAVORED';
  else if (compositionValue >= 54) verdict = 'SLIGHTLY_FAVORED';
  else if (compositionValue <= 32) verdict = 'EXTREMELY_DISADVANTAGED';
  else if (compositionValue <= 40) verdict = 'DISADVANTAGED';
  else if (compositionValue <= 46) verdict = 'SLIGHTLY_DISADVANTAGED';

  const effAB = unifiedEff.effAB;
  const effBA = unifiedEff.effBA;
  // Merge trace events with backward-compatible typing
  const allTraces: MechanicalTraceEvent[] = [
    ...ledgerAB.getEvents().map(e => ({
      mechanicalEventId: e.mechanicalEventId,
      category: e.category,
      sourceChampions: e.sourceChampions,
      sourceChampionId: e.sourceChampions[0] || 'Unknown',
      sourceMechanics: e.sourceMechanics,
      sourceMechanic: e.sourceMechanics.join(', '),
      targetChampions: e.targetChampions,
      targetChampionId: e.targetChampions[0] || 'Unknown',
      targetMechanics: e.targetMechanics,
      targetMechanic: e.targetMechanics.join(', '),
      context: e.context.formationContext,
      counterplay: e.counterplay.mechanics.join(', '),
      consequence: e.immediateConsequence,
      netShift: e.netShift,
      effectiveShift: effAB.get(e) ?? 0,
      accepted: Boolean(e.accepted),
      rejectionReason: e.rejectionReason
    })),
    ...ledgerBA.getEvents().map(e => ({
      mechanicalEventId: e.mechanicalEventId,
      category: e.category,
      sourceChampions: e.sourceChampions,
      sourceChampionId: e.sourceChampions[0] || 'Unknown',
      sourceMechanics: e.sourceMechanics,
      sourceMechanic: e.sourceMechanics.join(', '),
      targetChampions: e.targetChampions,
      targetChampionId: e.targetChampions[0] || 'Unknown',
      targetMechanics: e.targetMechanics,
      targetMechanic: e.targetMechanics.join(', '),
      context: e.context.formationContext,
      counterplay: e.counterplay.mechanics.join(', '),
      consequence: e.immediateConsequence
        .replace(/\bAllied\b/g, '__ENEMY_CAP__')
        .replace(/\ballied\b/g, '__ENEMY_LOW__')
        .replace(/\bEnemy\b/g, 'Allied')
        .replace(/\benemy\b/g, 'allied')
        .replace(/__ENEMY_CAP__/g, 'Enemy')
        .replace(/__ENEMY_LOW__/g, 'enemy'),
      netShift: -e.netShift, // Inverted for enemy perspective
      effectiveShift: -(effBA.get(e) ?? 0),
      accepted: Boolean(e.accepted),
      rejectionReason: e.rejectionReason
    }))
  ];

  const advantages = ledgerAB.getAdvantages().map(localizeStrategicConsequenceEs);
  const disadvantages = ledgerAB.getDisadvantages().map(localizeStrategicConsequenceEs);
  const holisticSelf = buildHolisticProfile(allySquad, enemySquad, {
    boardIR,
    allySide,
  });
  const { counts, dimensions } = holisticSelf;
  const frontlinersCount = counts.tanks + counts.bruisers;
  const hasRangedCore = allySquad.some(a => !a.cap.isMelee && a.cap.attackRange >= 500);
  const hasDedicatedSplit = allySquad.some(a => (a.role === 'TOP' || a.role === 'MID') && isGeneralizedSplitPusher(a.championId));
  const hasBacklineThreat =
    allySquad.some(a => a.cap.mobility.dashIntensity === 'HIGH' || a.cap.mobility.hasBlinks) ||
    counts.engageTools > 0;

  const interactionBreakdown: InteractionBreakdown = {
    engage:
      advantages.find(a => a.toLowerCase().includes('initiat')) ||
      (allySquad.length >= 2 && counts.engageTools === 0
        ? 'Sin iniciador primario confirmado en la alineación; el equipo depende de picks aislados, escaramuzas o errores rivales.'
        : counts.engageTools === 1
        ? 'Iniciación apoyada en una sola pieza; la entrada depende de sus enfriamientos y ángulo.'
        : 'Vectores de iniciación disponibles condicionados a la coordinación grupal.'),
    disengage:
      advantages.find(a => a.toLowerCase().includes('disengage') || a.toLowerCase().includes('peel')) ||
      (allySquad.length >= 2 && counts.disengageTools === 0
        ? 'Sin herramientas dedicadas de pelado o desenganche; la retaguardia queda expuesta frente a entradas directas.'
        : 'Cobertura defensiva y herramientas de desenganche presentes para contener entradas frontales.'),
    frontline:
      advantages.find(a => a.toLowerCase().includes('frontline') || a.toLowerCase().includes('durab')) ||
      (allySquad.length >= 2 && counts.tanks === 0 && frontlinersCount === 0
        ? 'Sin tanque ni primera línea resistente confirmada; carece de mitigación frontal para combates prolongados 5v5.'
        : counts.tanks === 0 && frontlinersCount >= 1
        ? 'Primera línea sostenida por luchadores sin tanque puro de mitigación; vulnerable a combates frontales largos.'
        : counts.tanks === 1
        ? 'Primera línea apoyada en un único tanque; su caída expone la retaguardia.'
        : 'Durabilidad frontal múltiple frente al volumen de daño enemigo.'),
    backlineAccess:
      advantages.find(a => a.toLowerCase().includes('dive') || a.toLowerCase().includes('carry')) ||
      (allySquad.length >= 2 && !hasBacklineThreat
        ? 'Acceso limitado hacia la retaguardia rival; depende de superar primero la línea frontal enemiga.'
        : 'Ventanas de acceso a retaguardia dependientes de enfriamientos defensivos y control de flancos.'),
    damageProfile:
      advantages.find(a => a.toLowerCase().includes('damage') || a.toLowerCase().includes('armor') || a.toLowerCase().includes('resist')) ||
      (allySquad.length >= 3 && counts.magicMono === 0 && counts.mixedOrTrue === 0
        ? 'Perfil concentrado en daño físico sin amenaza mágica relevante; expuesto a acumulación temprana de armadura.'
        : allySquad.length >= 3 && counts.physicalMono === 0 && counts.mixedOrTrue === 0
        ? 'Perfil concentrado en daño mágico sin amenaza física sostenida; expuesto a resistencia mágica en peleas largas.'
        : counts.physicalMono >= 1 && (counts.magicMono >= 1 || counts.mixedOrTrue >= 1)
        ? 'Distribución mixta de daño físico y mágico que dificulta la acumulación unilateral de resistencias.'
        : 'Perfil de daño en definición según los carriles aún pendientes.'),
    rangeAndSpacing:
      advantages.find(a => a.toLowerCase().includes('range') || a.toLowerCase().includes('poke') || a.toLowerCase().includes('spacing')) ||
      (allySquad.length >= 3 && !hasRangedCore
        ? 'Alineación sin alcance sostenido relevante; vulnerable a desgaste a distancia y control de zona enemigo.'
        : 'Control de espacio y alcance equilibrado en escaramuzas de río y asedio.'),
    waveAndObjectives:
      advantages.find(a => a.toLowerCase().includes('tempo') || a.toLowerCase().includes('objective') || a.toLowerCase().includes('wave')) ||
      (allySquad.length >= 3 && counts.waveclearStrong === 0
        ? 'Limpieza de oleadas limitada para defender torres en inferioridad o ganar prioridad hacia objetivos.'
        : 'Ritmo de oleadas y control de objetivos sujeto a prioridad de los carriles confirmados.'),
    splitPush:
      advantages.find(a => a.toLowerCase().includes('split') || a.toLowerCase().includes('sidelane')) ||
      (!hasDedicatedSplit
        ? 'Sin duelista dedicado de presión lateral; la ejecución macro depende de agrupaciones en torno a objetivos.'
        : 'Presión lateral disponible siempre que el núcleo restante sostenga las oleadas centrales.'),
    pickPotential:
      advantages.find(a => a.toLowerCase().includes('pick') || a.toLowerCase().includes('hook') || a.toLowerCase().includes('isolat')) ||
      (allySquad.length >= 2 && counts.pickTools === 0
        ? 'Potencial limitado de captura rápida o aislamiento; depende de peleas estructuradas en objetivos.'
        : 'Herramientas de captura e intercepción disponibles sobre rotaciones rivales.'),
    teamfightStructure:
      advantages.find(a => a.toLowerCase().includes('wombo') || a.toLowerCase().includes('teamfight') || a.toLowerCase().includes('combo')) ||
      (allySquad.length >= 3 && dimensions.teamfight5v5 < 45
        ? 'Estructura 5v5 frágil: faltan piezas complementarias de primera línea, iniciación o cobertura.'
        : 'Coordinación de pelea 5v5 equilibrada según tiempos de entrada y selección de objetivos.')
  };

  const keyInteractions: string[] = allTraces
    .filter(t => t.accepted && Math.abs(t.netShift) >= 3.0)
    .slice(0, 6)
    .map(t => `${t.consequence} (${t.netShift > 0 ? '+' : ''}${t.netShift})`);

  const buildPopulatedProfile = (participants: TeamCompositionParticipant[], squad: EvaluatedParticipant[]): TeamSystemProfile => {
    const capMap = new Map<string, ChampionCapabilities>();
    const profMap = new Map<string, ChampionLaneProfile>();
    for (const s of squad) {
      capMap.set(s.championId, s.cap);
      if (s.prof) profMap.set(s.championId, s.prof);
    }
    return { participants, capabilities: capMap, laneProfiles: profMap, initiators: [], peelDisengageTools: [], flankDivers: [], frontlineAnchors: [], sustainedShredders: [], artilleryPokers: [], sideLaneDuelists: [], hypercarries: [], womboSetups: [], womboConsumers: [] };
  };
  const allyProfileObj = buildPopulatedProfile(input.allyTeam, allySquad);
  const enemyProfileObj = buildPopulatedProfile(input.enemyTeam, enemySquad);

  const allyPlans = identifyTeamWinConditions(allyProfileObj, enemyProfileObj, { boardIR, allySide });
  const enemyPlans = identifyTeamWinConditions(enemyProfileObj, allyProfileObj, { boardIR, allySide: enemySide });
  const scenarioMatrix = !input.lightweight && allySquad.length > 0 && enemySquad.length > 0
    ? buildScenarioMatrix(allyProfileObj, enemyProfileObj, allyPlans, enemyPlans)
    : undefined;
  const coachingPlan = !input.lightweight && allySquad.length >= 2 && enemySquad.length >= 1
    ? buildConcreteCoachingPlan('BLUE', allyProfileObj, enemyProfileObj, allyPlans, enemyPlans)
    : undefined;

  const primaryWinCondition = allyPlans[0]?.winCondition ?? 'FRONT_TO_BACK_TEAMFIGHT';
  const enemyWinCondition = enemyPlans[0]?.winCondition ?? 'FRONT_TO_BACK_TEAMFIGHT';
  const realizableWinConditions = allyPlans.filter(p => p.realizable).map(p => p.winCondition);
  const secondaryWinCondition = allyPlans.find(p => p.winCondition !== primaryWinCondition && p.realizable)?.winCondition || allyPlans[1]?.winCondition;
  const potentialWinConditions = allyPlans.map(p => p.winCondition);

  const positiveTraces = allTraces.filter(t => t.accepted && t.netShift > 0);
  const mechanicalAdvantageCount = positiveTraces.length;
  const mechanicalIntensitySum = Math.round(positiveTraces.reduce((sum, t) => sum + t.netShift, 0) * 10) / 10;

  // Differentiate confirmed vs unresolved aspects vs conditional risks
  const confirmedAspects: string[] = [];
  const unresolvedAspects: string[] = [];
  const conditionalRisks: string[] = [];

  for (const a of allySquad) {
    if (a.cap.utility.inflatedResistancesTank) {
      confirmedAspects.push(`${a.championId} (${a.role}) aporta solidez de tanque y ancla de mitigación frontal.`);
    }
    if (a.cap.crowdControl.createsAntiDashZone || a.cap.crowdControl.hasGrounding) {
      confirmedAspects.push(`${a.championId} (${a.role}) aporta herramientas activas de anclaje e interrupción anti-desplazamiento (anti-dash/grounding).`);
    } else if (
      a.cap.crowdControl.hasDisengagePeel &&
      (isPeelerChampion(a.championId) || a.role === 'SUPPORT' || a.cap.utility.inflatedResistancesTank || a.cap.utility.hasEnchanterSteroid)
    ) {
      confirmedAspects.push(`${a.championId} (${a.role}) aporta herramientas de control, dispersión y desenganche reactivo (disengage/peel).`);
    }
    if (a.cap.offensive.hasAOEInitiation) {
      confirmedAspects.push(`${a.championId} (${a.role}) aporta potencial de iniciación y control en área.`);
    }
  }
  if (confirmedAspects.length === 0 && allySquad.length > 0) {
    confirmedAspects.push(`Selección confirmada: ${allySquad.map(a => `${a.championId} (${a.role})`).join(', ')}.`);
  }

  const allyOpenRoles = allySideIR.openRoles;
  const hasRangedCarry = allySquad.some(a => !a.cap.isMelee && (a.role === 'ADC' || a.role === 'MID') && a.cap.attackRange >= 500);

  if (!isDraftComplete) {
    if (!hasRangedCarry && (allyOpenRoles.includes('ADC') || allyOpenRoles.includes('MID'))) {
      unresolvedAspects.push('Los picks restantes deberían aportar suficiente daño sostenido a distancia o herramientas de acceso para evitar una composición vulnerable al kite.');
    }
    if (!allySquad.some(a => a.cap.utility.inflatedResistancesTank) && (allyOpenRoles.includes('TOP') || allyOpenRoles.includes('SUPPORT') || allyOpenRoles.includes('JUNGLE'))) {
      unresolvedAspects.push('El equipo aún puede incorporar anclas de durabilidad frontal en las posiciones pendientes de selección.');
    }
    if (unknownSlots > 0) {
      unresolvedAspects.push(`Faltan ${unknownSlots} selecciones aliadas para definir la condición de victoria final y el perfil de daño.`);
    } else if (unknownEnemySlots > 0) {
      unresolvedAspects.push(`Falta revelar ${unknownEnemySlots} selección(es) rival(es) para cerrar la lectura definitiva del 5v5.`);
    }
  }

  const enemyAntiDashOrGrounding = enemySquad.filter(b => b.cap.crowdControl.createsAntiDashZone || b.cap.crowdControl.hasGrounding);
  if (enemyAntiDashOrGrounding.length > 0) {
    const names = [...new Set(enemyAntiDashOrGrounding.map(b => b.championId))].join(', ');
    confirmedAspects.push(`Amenaza rival confirmada: ${names} cuenta(n) con herramientas activas de anclaje o interrupción de desplazamientos (anti-dash/grounding).`);
  }

  const maxHpEnemies = [...new Set(
    enemySquad
      .filter(b =>
        b.cap.offensive.hasPercentMaxHp &&
        !b.cap.utility.inflatedResistancesTank &&
        !(b.cap.isMelee && b.cap.offensive.hasDelayedExecute && !b.cap.offensive.isAutoAttackReliant) &&
        !isMajorTrueDamageThreat(b.cap)
      )
      .map(b => b.championId)
  )];
  if (maxHpEnemies.length > 0) {
    conditionalRisks.push(`El daño porcentual de vida máxima de ${maxHpEnemies.join(', ')} representa una amenaza al aguante frontal si el combate se prolonga.`);
  }
  const trueDmgEnemies = [...new Set(enemySquad.filter(b => isMajorTrueDamageThreat(b.cap)).map(b => b.championId))];
  if (trueDmgEnemies.length > 0) {
    conditionalRisks.push(`El daño verdadero sostenido o de ejecución de ${trueDmgEnemies.join(', ')} elude la mitigación defensiva directa.`);
  }

  if (enemySideIR.emptySlotUncertainty.hasEmptySlots) {
    if (maxHpEnemies.length === 0 && trueDmgEnemies.length === 0) {
      conditionalRisks.push('Un rival que termine incorporando daño porcentual o verdadero en selecciones futuras podría reducir la eficiencia de la primera línea.');
    }
    if (enemyAntiDashOrGrounding.length === 0 && allySquad.some(a => a.cap.mobility.hasDashes)) {
      conditionalRisks.push('Un rival que incorpore herramientas activas de anclaje o interrupción de desplazamientos (anti-dash/grounding) en selecciones futuras podría reducir la fluidez de las iniciaciones frontales.');
    }
  }

  const isAllyComplete = unknownSlots === 0;
  let winConditionState: WinConditionState = 'UNRESOLVED';
  if (isDraftComplete) {
    winConditionState = realizableWinConditions.length > 0 ? 'CLEAR_WIN_CONDITION' : 'WEAK_WIN_CONDITION';
  } else if (isAllyComplete) {
    winConditionState = realizableWinConditions.length > 0 ? 'CLEAR_WIN_CONDITION' : 'WEAK_WIN_CONDITION';
  } else {
    winConditionState = allySquad.length >= 4 && realizableWinConditions.length > 0 ? 'CLEAR_WIN_CONDITION' : 'UNRESOLVED';
  }

  const executionConstraints: string[] = [];
  const adcOrMidOpen = allyOpenRoles.includes('ADC') || allyOpenRoles.includes('MID');

  if (!hasRangedCarry && (isAllyComplete || !adcOrMidOpen)) {
    executionConstraints.push('Composición enteramente dependiente de combate cuerpo a cuerpo sin daño sostenido a distancia; alta vulnerabilidad a kiting y asedio pasivo rival si falla la iniciación.');
  }

  if (roleEconomy.coherenceVerdict === 'STRUCTURALLY_COSTLY' && isAllyComplete) {
    executionConstraints.push(`Costos estructurales por posiciones no convencionales (${roleEconomy.unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}): la composición carece de ${roleEconomy.missingCoreFunctions.join(' y ')}, forzando una ejecución de margen estrecho.`);
  }

  const realizableWinConLabels = realizableWinConditions.map(formatWinConditionEs);
  if (isDraftComplete) {
    if (realizableWinConditions.length === 1) {
      executionConstraints.push(`Condición de victoria univectorial (${realizableWinConLabels[0]}): el equipo depende exclusivamente de forzar este plan sin alternativas viables si el rival lo neutraliza.`);
    } else if (realizableWinConditions.length === 0) {
      executionConstraints.push('Sin condición de victoria nítidamente realizable: el draft carece de los prerrequisitos fundamentales para imponer un plan de mapa coherente.');
    }
  } else if (isAllyComplete) {
    if (realizableWinConditions.length === 1) {
      executionConstraints.push(`Condición de victoria aliada univectorial (${realizableWinConLabels[0]}): los 5 aliados ya están fijados y dependen de ejecutar este plan frente a lo que cierre el rival.`);
    } else if (realizableWinConditions.length === 0) {
      executionConstraints.push('Sin condición de victoria nítidamente realizable en los 5 picks aliados confirmados.');
    }
  } else if (realizableWinConditions.length === 0) {
    executionConstraints.push('Condición de victoria en definición: Con draft parcial, el plan de partida definitivo depende de complementar las funciones restantes en las siguientes fases.');
  }

  if (primaryWinCondition === 'WOMBO_COMBO') {
    executionConstraints.push('Ventana de ejecución coordinada: Requiere sincronizar definitivas de control e impacto en área en cuellos de botella de objetivos neutrales.');
  }

  const clampSub = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const jgLaneEvents = allySquad.length >= 2 ? analyzeJungleLaneDependencies(allySquad, enemySquad).events : [];
  const jgLaneShift = jgLaneEvents.reduce((s, e) => s + e.shift, 0);
  const wcSysSelf = allySquad.length >= 2 ? evaluateWinConditionSystem(allySquad, enemySquad, { boardIR, allySide }) : { synergies: [], conflicts: [] };
  const botAdc = allySquad.find(a => a.role === 'ADC');
  const botSup = allySquad.find(a => a.role === 'SUPPORT');
  const laneSynergyBase = botAdc && botSup
    ? 50 + (botAdc.cap.offensive.isAutoAttackReliant && botSup.cap.utility.hasEnchanterSteroid ? 18 : 0) + (botSup.cap.defensive.hasAllyRescue || botSup.cap.crowdControl.hasHook ? 10 : 0)
    : 50;
  const antiSynergyMag =
    (wcSysSelf.conflicts as Array<{ shift: number }>).reduce((s, c) => s + Math.abs(Math.min(0, c.shift)), 0) +
    allTraces.filter(t => t.accepted && t.netShift < 0 && t.category === 'EXECUTION_REDUNDANCY').reduce((s, t) => s + Math.abs(t.netShift), 0);

  const synergyBreakdown: CompositionSynergyBreakdown = {
    laneSynergy: clampSub(laneSynergyBase),
    jungleLaneSynergy: clampSub(50 + jgLaneShift * 6),
    globalCompSynergy: clampSub((holisticSelf.dimensions.teamfight5v5 + holisticSelf.dimensions.winConditionClarity + holisticSelf.dimensions.vulnerabilitySafety) / 3),
    teamfightSynergy: clampSub(holisticSelf.dimensions.teamfight5v5),
    carryProtection: clampSub(holisticSelf.dimensions.carryProtection),
    engageFollowUp: clampSub(
      holisticSelf.counts.womboSetups >= 2
        ? Math.min(100, holisticSelf.dimensions.engage + 12)
        : holisticSelf.dimensions.engage * 0.75 + holisticSelf.dimensions.teamfight5v5 * 0.25
    ),
    objectiveControl: clampSub(holisticSelf.dimensions.objectiveControl),
    damageBalance: clampSub(holisticSelf.dimensions.damageMix),
    antiSynergyPenalty: Math.round(antiSynergyMag * 10) / 10,
    winConditionSupport: clampSub(allyPlans[0]?.score ?? 50),
  };

  return {
    compositionValue,
    verdict,
    primaryWinCondition,
    secondaryWinCondition,
    enemyWinCondition,
    enemyCounterCondition: enemyPlans[0]?.reasons?.[0] ?? 'Counter playmaking and vision discipline',
    potentialWinConditions,
    realizableWinConditions,
    strategicAdvantages: advantages,
    strategicDisadvantages: disadvantages,
    interactionBreakdown,
    keyInteractions,
    executionDependencies: ['Maintain vision control around Dragon and Baron choke points.'],
    redundancy: ['Multi-vector tactical execution across primary roles.'],
    adaptationOptions: ['Adapt fight pacing to enemy defensive cooldown availability.'],
    compositionExplanation: `Composition value evaluated at ${compositionValue}/100 with ${ledgerAB.getAcceptedEvents().length} allied mechanical interactions.`,
    trace: allTraces,
    mechanicalAdvantageCount,
    mechanicalIntensitySum,
    roleEconomy,
    detailedPlans: allyPlans,
    executionConstraints,
    draftCompleteness: completenessInfo,
    confirmedAspects,
    unresolvedAspects,
    conditionalRisks,
    winConditionState,
    synergyBreakdown,
    scenarioMatrix,
    coachingPlan,
  };
}

import { evaluateWinConditionSystem, identifyTeamWinConditions } from './compositionWinConditions';
export * from './compositionWinConditions';

export * from './compositionTemporal';
