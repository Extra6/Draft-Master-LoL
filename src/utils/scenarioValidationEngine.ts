/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DraftScenario, Role, Side, Champion, TurnType, DRAFT_ORDER } from '../types';
import type { BuilderRecommendation } from '../../server/geminiService';
import { OFFICIAL_173_CHAMPIONS } from './officialChampionsData';
import { getChampionRoleProfile, getRoleViabilityAssessment } from './championRoles';

export const ALL_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export interface ScenarioValidationResult {
  isValid: boolean;
  errors: string[];
  inferredTargetRole?: Role | null;
  inferredEnemyTarget?: { championId: string; role: Role } | null;
}

export interface CanonicalScenarioArchetype {
  id: string;
  title: string;
  theme: string;
  dilemma: string;
  decisionClarity: 'OBVIOUS' | 'BALANCED_ALTERNATIVES' | 'HIGH_TRADE_OFFS' | 'FLEX_UNCERTAINTY' | 'OFF_META_CONTEXT';
  synergyProfile: 'OBVIOUS_COMBO' | 'SUBTLE_DISTRIBUTED';
  defaultTargetRole: Role;
  recommendedEnemyTargetRole?: Role;
  hideEnemyRoles?: boolean;
  samplePicksBlue: { championId: string; role: Role }[];
  samplePicksRed: { championId: string; role: Role }[];
  bansA: string[];
  bansB: string[];
  goalTemplate: (targetRole: Role, enemyTarget?: { championId: string; role: Role } | null) => string;
}

/**
 * Single Source of Truth for the 15 canonical competitive drafting themes (Sec 10).
 * Every archetype teaches a distinct strategic decision without cosmetic repetition.
 */
export const CANONICAL_SCENARIO_ARCHETYPES: CanonicalScenarioArchetype[] = [
  {
    id: 'flex-ambiguity',
    title: 'Ambigüedad de Flex Picks y Carriles Ocultos',
    theme: 'El rival seleccionó campeones versátiles cuyas asignaciones finales permanecen ocultas. Debes elegir una respuesta adaptable o un flex pick que no quede expuesto ante rotaciones inesperadas.',
    dilemma: 'Navegar la incertidumbre de carriles enemigos manteniendo prioridad sin exponer un counter frágil.',
    decisionClarity: 'FLEX_UNCERTAINTY',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'MID',
    hideEnemyRoles: true,
    samplePicksBlue: [
      { championId: 'XinZhao', role: 'TOP' },
      { championId: 'Poppy', role: 'JUNGLE' },
      { championId: 'Sivir', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Karma', role: 'MID' },
      { championId: 'Gragas', role: 'TOP' },
      { championId: 'Alistar', role: 'SUPPORT' }
    ],
    bansA: ['Swain', 'Pantheon', 'Neeko', 'Sett', 'Lucian'],
    bansB: ['Maokai', 'Heimerdinger', 'Morgana', 'TahmKench', 'Vi'],
    goalTemplate: (targetRole) =>
      `Asegura un campeón flexible y estable para ${targetRole} que mantenga opciones abiertas frente a los picks ambiguos del rival.`
  },
  {
    id: 'blind-pick-safety',
    title: 'Estabilidad en Selección a Ciegas (Blind Pick)',
    theme: 'Tu oponente directo aún no ha revelado su elección en este carril. Seleccionar un campeón vulnerable a counters duros cedería el control temprano del mapa.',
    dilemma: 'Priorizar seguridad de oleada, rango y utilidad grupal cuando el matchup de línea sigue abierto.',
    decisionClarity: 'BALANCED_ALTERNATIVES',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'MID',
    samplePicksBlue: [
      { championId: 'Sejuani', role: 'JUNGLE' },
      { championId: 'Renekton', role: 'TOP' },
      { championId: 'Ezreal', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'LeeSin', role: 'JUNGLE' },
      { championId: 'Nautilus', role: 'SUPPORT' },
      { championId: 'KaiSa', role: 'ADC' }
    ],
    bansA: ['Sylas', 'LeBlanc', 'Irelia', 'Draven', 'Blitzcrank'],
    bansB: ['Orianna', 'Azir', 'Syndra', 'Lulu', 'Jax'],
    goalTemplate: (targetRole) =>
      `Asegura una selección a ciegas segura y autosuficiente para ${targetRole} capaz de sostener oleadas sin quedar neutralizada por futuros counterpicks.`
  },
  {
    id: 'counterpick',
    title: 'Respuesta Directa de Línea (Counterpick)',
    theme: 'El oponente fijó una amenaza de carril expuesta que depende de condiciones mecánicas específicas para dominar. Tienes la oportunidad de responder directamente en el mismo carril.',
    dilemma: 'Maximizar la ventaja directa en fase de líneas sin romper la cohesión del 5v5.',
    decisionClarity: 'HIGH_TRADE_OFFS',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'TOP',
    recommendedEnemyTargetRole: 'TOP',
    samplePicksBlue: [
      { championId: 'JarvanIV', role: 'JUNGLE' },
      { championId: 'Orianna', role: 'MID' },
      { championId: 'Varus', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Camille', role: 'TOP' },
      { championId: 'Viego', role: 'JUNGLE' },
      { championId: 'Leona', role: 'SUPPORT' }
    ],
    bansA: ['Fiora', 'Kennen', 'Jayce', 'Rumble', 'Gnar'],
    bansB: ['Jax', 'Poppy', 'Renekton', 'Shen', 'Malphite'],
    goalTemplate: (targetRole, enemyTarget) =>
      enemyTarget
        ? `Selecciona un counter directo en ${targetRole} para neutralizar a ${enemyTarget.championId} (${enemyTarget.role}) en fase de líneas y mid-game.`
        : `Asegura un counter directo en ${targetRole} que castigue el carril descubierto del rival.`
  },
  {
    id: 'lane-matchup',
    title: 'Control de Prioridad y Rotación Temprana',
    theme: 'La escaramuza temprana en río exige empuje de oleada y ventaja de intercambios en el carril asignado para acompañar al jungla en objetivos neutrales.',
    dilemma: 'Elegir entre prioridad de empuje inmediato niveles 1-6 o estabilidad de escalado.',
    decisionClarity: 'BALANCED_ALTERNATIVES',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'MID',
    recommendedEnemyTargetRole: 'MID',
    samplePicksBlue: [
      { championId: 'XinZhao', role: 'JUNGLE' },
      { championId: 'Aatrox', role: 'TOP' },
      { championId: 'Rell', role: 'SUPPORT' }
    ],
    samplePicksRed: [
      { championId: 'Kassadin', role: 'MID' },
      { championId: 'Kindred', role: 'JUNGLE' },
      { championId: 'Jinx', role: 'ADC' }
    ],
    bansA: ['Taliyah', 'Ahri', 'Tristana', 'Nidalee', 'Braum'],
    bansB: ['Viktor', 'Yone', 'Akali', 'Thresh', 'Caitlyn'],
    goalTemplate: (targetRole, enemyTarget) =>
      enemyTarget
        ? `Domina el enfrentamiento de ${targetRole} frente a ${enemyTarget.championId} para generar prioridad de oleada hacia escaramuzas de río.`
        : `Asegura prioridad temprana en ${targetRole} para habilitar rotaciones de jungla y río.`
  },
  {
    id: 'composition-building',
    title: 'Construcción Estructural de Composición',
    theme: 'La alineación ya cuenta con piezas clave reveladas, pero necesita cubrir una función estructural faltante (iniciación, línea frontal o limpieza) para cerrar un plan 5v5 realizable.',
    dilemma: 'Completar la pieza estructural que falta sin duplicar debilidades en carril.',
    decisionClarity: 'HIGH_TRADE_OFFS',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'SUPPORT',
    samplePicksBlue: [
      { championId: 'Jayce', role: 'TOP' },
      { championId: 'Nidalee', role: 'JUNGLE' },
      { championId: 'Ezreal', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Ornn', role: 'TOP' },
      { championId: 'Sejuani', role: 'JUNGLE' },
      { championId: 'Jhin', role: 'ADC' }
    ],
    bansA: ['Braum', 'Alistar', 'Nautilus', 'Rakan', 'Poppy'],
    bansB: ['Karma', 'Lux', 'Thresh', 'Leona', 'Janna'],
    goalTemplate: (targetRole) =>
      `Completa la estructura de equipo desde ${targetRole} aportando la función grupal pendiente (desenganche, control o primera línea).`
  },
  {
    id: 'damage-distribution',
    title: 'Equilibrio y Distribución del Perfil de Daño',
    theme: 'Los primeros picks ya comprometieron fuertemente un solo tipo de daño. Si el equipo no diversifica su perfil ofensivo, la primera línea rival acumulará una única resistencia a bajo costo.',
    dilemma: 'Balancear daño mágico y físico entre las fuentes de daño sin perder prioridad en carril.',
    decisionClarity: 'OBVIOUS',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'MID',
    recommendedEnemyTargetRole: 'TOP',
    samplePicksBlue: [
      { championId: 'Renekton', role: 'TOP' },
      { championId: 'Viego', role: 'JUNGLE' },
      { championId: 'Lucian', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Malphite', role: 'TOP' },
      { championId: 'Sejuani', role: 'JUNGLE' },
      { championId: 'Ashe', role: 'ADC' }
    ],
    bansA: ['Rammus', 'KSante', 'Ornn', 'Taric', 'Braum'],
    bansB: ['Sylas', 'Ahri', 'Azir', 'Gwen', 'Brand'],
    goalTemplate: (targetRole) =>
      `Diversifica el perfil de daño del equipo desde ${targetRole} aportando daño mágico o penetración para castigar acumulación de armadura rival.`
  },
  {
    id: 'anti-dive',
    title: 'Respuesta Táctica: Anti-Dive y Pelado',
    theme: 'El equipo enemigo ensambló una composición agresiva de salto e iniciación profunda. Tu alineación requiere anclaje anti-desplazamiento, desenganche o rescate para proteger a los carries.',
    dilemma: 'Frenar la zambullida rival sin sacrificar presencia en objetivos ni daño sostenido.',
    decisionClarity: 'HIGH_TRADE_OFFS',
    synergyProfile: 'OBVIOUS_COMBO',
    defaultTargetRole: 'SUPPORT',
    samplePicksBlue: [
      { championId: 'Aatrox', role: 'TOP' },
      { championId: 'Orianna', role: 'MID' },
      { championId: 'Jinx', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Vi', role: 'JUNGLE' },
      { championId: 'Camille', role: 'TOP' },
      { championId: 'Alistar', role: 'SUPPORT' }
    ],
    bansA: ['Draven', 'Leona', 'Zac', 'Yasuo', 'Yone'],
    bansB: ['Poppy', 'Lulu', 'Taliyah', 'Braum', 'Thresh'],
    goalTemplate: (targetRole) =>
      `Asegura herramientas concretas de pelado o anti-dive en ${targetRole} para neutralizar los saltos enemigos sobre tu retaguardia.`
  },
  {
    id: 'dive',
    title: 'Ejecución de Zambullida Coordinada (Dive)',
    theme: 'El equipo enemigo protege a carries inmóviles de largo alcance. Se requiere acceso coordinado sobre la retaguardia rival para colapsar antes de sufrir desgaste.',
    dilemma: 'Comprometer herramientas de acceso sin quedar aislado frente al desenganche enemigo.',
    decisionClarity: 'BALANCED_ALTERNATIVES',
    synergyProfile: 'OBVIOUS_COMBO',
    defaultTargetRole: 'JUNGLE',
    recommendedEnemyTargetRole: 'ADC',
    samplePicksBlue: [
      { championId: 'Camille', role: 'TOP' },
      { championId: 'Galio', role: 'MID' },
      { championId: 'Kaisa', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Xerath', role: 'MID' },
      { championId: 'Jinx', role: 'ADC' },
      { championId: 'Soraka', role: 'SUPPORT' }
    ],
    bansA: ['Poppy', 'Janna', 'Braum', 'Morgana', 'Kindred'],
    bansB: ['Nocturne', 'Vi', 'JarvanIV', 'Hecarim', 'Diana'],
    goalTemplate: (targetRole) =>
      `Aporta iniciación móvil y acceso directo desde ${targetRole} para habilitar el dive coordinado hacia la retaguardia rival.`
  },
  {
    id: 'poke-vs-engage',
    title: 'Poke y Asedio a Distancia vs Iniciación',
    theme: 'Una alineación busca desgastar desde rango seguro antes del combate alrededor de objetivos, mientras la opuesta intenta cerrar la brecha abruptamente con flanqueos o cargas.',
    dilemma: 'Sostener rango de asedio y control de flancos sin quedar expuesto a iniciaciones forzadas.',
    decisionClarity: 'BALANCED_ALTERNATIVES',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'MID',
    recommendedEnemyTargetRole: 'MID',
    samplePicksBlue: [
      { championId: 'Jayce', role: 'TOP' },
      { championId: 'Varus', role: 'ADC' },
      { championId: 'Karma', role: 'SUPPORT' }
    ],
    samplePicksRed: [
      { championId: 'Ornn', role: 'TOP' },
      { championId: 'XinZhao', role: 'JUNGLE' },
      { championId: 'Nautilus', role: 'SUPPORT' }
    ],
    bansA: ['Hecarim', 'Rakan', 'Malphite', 'Zac', 'Nocturne'],
    bansB: ['Zoe', 'Ezreal', 'Xerath', 'Nidalee', 'Lux'],
    goalTemplate: (targetRole) =>
      `Refuerza el plan de rango/asedio o asegura respuesta contra iniciación desde ${targetRole} para controlar las entradas a objetivos.`
  },
  {
    id: 'split-push',
    title: 'Presión Lateral 1-3-1 y Duelismo en Side Lane',
    theme: 'La partida se definirá mediante presión asimétrica en carriles laterales y defensa 4v5. El equipo necesita ya sea un duelista estructural o limpieza segura a distancia para sostener el mapa.',
    dilemma: 'Equilibrar presión de duelo 1v1 lateral contra el riesgo de colapso 5v4 en carril central.',
    decisionClarity: 'HIGH_TRADE_OFFS',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'TOP',
    recommendedEnemyTargetRole: 'TOP',
    samplePicksBlue: [
      { championId: 'Sejuani', role: 'JUNGLE' },
      { championId: 'Anivia', role: 'MID' },
      { championId: 'Sivir', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Malphite', role: 'TOP' },
      { championId: 'Amumu', role: 'JUNGLE' },
      { championId: 'Orianna', role: 'MID' }
    ],
    bansA: ['Jax', 'Gwen', 'Trundle', 'Shen', 'Poppy'],
    bansB: ['Fiora', 'Camille', 'Yorick', 'Tryndamere', 'Braum'],
    goalTemplate: (targetRole, enemyTarget) =>
      enemyTarget
        ? `Define la presión lateral en ${targetRole} frente a ${enemyTarget.championId} manteniendo equilibrio entre duelo 1v1 y supervivencia del núcleo de 4.`
        : `Consolida la presión lateral en ${targetRole} sin dejar al núcleo de 4 vulnerable al colapso rival.`
  },
  {
    id: 'front-to-back',
    title: 'Pelea Agrupada Front-to-Back y Wombo',
    theme: 'Ambos equipos perfilan composiciones orientadas a choques 5v5 alrededor de Dragón y Barón. Una primera línea resistente y cadenas de control en área definirán el combate frontal.',
    dilemma: 'Completar la sinergia de control y daño agrupado sin dejar brechas defensivas.',
    decisionClarity: 'OBVIOUS',
    synergyProfile: 'OBVIOUS_COMBO',
    defaultTargetRole: 'MID',
    recommendedEnemyTargetRole: 'MID',
    samplePicksBlue: [
      { championId: 'Malphite', role: 'TOP' },
      { championId: 'Amumu', role: 'JUNGLE' },
      { championId: 'MissFortune', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Gnar', role: 'TOP' },
      { championId: 'Syndra', role: 'MID' },
      { championId: 'Rell', role: 'SUPPORT' }
    ],
    bansA: ['Sylas', 'Braum', 'Janna', 'Yasuo', 'Poppy'],
    bansB: ['Orianna', 'Kennen', 'Wukong', 'Leona', 'Milio'],
    goalTemplate: (targetRole) =>
      `Asegura un campeón para ${targetRole} que complete la ejecución front-to-back o encadene control en peleas 5v5.`
  },
  {
    id: 'scaling-vs-early',
    title: 'Curva de Escalado Tardío vs Presión Temprana',
    theme: 'El equipo rival busca acelerar la partida antes de minuto 20 con selecciones de alto ritmo inicial. Debes decidir si estabilizar oleadas para escalar o responder en ritmo temprano.',
    dilemma: 'Evitar perder la partida antes de completar 3 objetos manteniendo un plan sólido a juego tardío.',
    decisionClarity: 'BALANCED_ALTERNATIVES',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'ADC',
    recommendedEnemyTargetRole: 'ADC',
    samplePicksBlue: [
      { championId: 'Ornn', role: 'TOP' },
      { championId: 'Maokai', role: 'JUNGLE' },
      { championId: 'Azir', role: 'MID' }
    ],
    samplePicksRed: [
      { championId: 'Renekton', role: 'TOP' },
      { championId: 'Elise', role: 'JUNGLE' },
      { championId: 'Draven', role: 'ADC' }
    ],
    bansA: ['Caitlyn', 'Lucian', 'LeeSin', 'Pantheon', 'Kalista'],
    bansB: ['Jinx', 'Smolder', 'KogMaw', 'Kayle', 'Kassadin'],
    goalTemplate: (targetRole, enemyTarget) =>
      enemyTarget
        ? `Asegura estabilidad y curva de escalado en ${targetRole} para resistir el ritmo temprano de ${enemyTarget.championId} y dominar el juego tardío.`
        : `Equilibra la curva de poder desde ${targetRole} para sobrevivir al ritmo temprano y capitalizar el escalado.`
  },
  {
    id: 'protect-the-carry',
    title: 'Protección de Hipercarry (Protect the Carry)',
    theme: 'Se ha fijado un hipercarry de altísimo daño sostenido en juego tardío. El éxito de la composición depende de sumar capas reales de pelado, escudos y primera línea protectora.',
    dilemma: 'Maximizar la supervivencia del hipercarry frente a amenazas enemigas sin perder control de mapa.',
    decisionClarity: 'OBVIOUS',
    synergyProfile: 'OBVIOUS_COMBO',
    defaultTargetRole: 'SUPPORT',
    samplePicksBlue: [
      { championId: 'Ornn', role: 'TOP' },
      { championId: 'Ivern', role: 'JUNGLE' },
      { championId: 'KogMaw', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Zed', role: 'MID' },
      { championId: 'JarvanIV', role: 'JUNGLE' },
      { championId: 'Rakan', role: 'SUPPORT' }
    ],
    bansA: ['Blitzcrank', 'Pyke', 'Kassadin', 'Vi', 'Malphite'],
    bansB: ['Lulu', 'Milio', 'Janna', 'Braum', 'Karma'],
    goalTemplate: (targetRole) =>
      `Refuerza la red de protección desde ${targetRole} con pelado, escudos o intercepción para habilitar al hipercarry aliado.`
  },
  {
    id: 'objective-control',
    title: 'Control de Foso y Objetivos Neutrales',
    theme: 'Las peleas alrededor de Dragón y Barón exigirán control espacial de accesos estrechos y daño sostenido consistente sobre objetivos épicos.',
    dilemma: 'Priorizar zonificación de río y DPS sostenido frente a escaramuzas abiertas.',
    decisionClarity: 'BALANCED_ALTERNATIVES',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'JUNGLE',
    samplePicksBlue: [
      { championId: 'Gnar', role: 'TOP' },
      { championId: 'Anivia', role: 'MID' },
      { championId: 'Ashe', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Wukong', role: 'JUNGLE' },
      { championId: 'Azir', role: 'MID' },
      { championId: 'Xayah', role: 'ADC' }
    ],
    bansA: ['Kindred', 'Taliyah', 'Maokai', 'Zyra', 'Brand'],
    bansB: ['Sejuani', 'Viego', 'Skarner', 'Poppy', 'Lillia'],
    goalTemplate: (targetRole) =>
      `Asegura un campeón en ${targetRole} que aporte control de zonas de río y presencia sólida para disputar Dragón y Barón.`
  },
  {
    id: 'mechanical-counterplay',
    title: 'Contrajuego Mecánico Específico (Pocket Pick)',
    theme: 'El oponente desplegó una amenaza con mecánicas definidas (movilidad continua, curación intensa, sigilo o canalización crítica). Identifica el mecanismo exacto del kit para anularlo.',
    dilemma: 'Aplicar contrajuego mecánico verificado sin sacrificar la funcionalidad del rol en 5v5.',
    decisionClarity: 'OFF_META_CONTEXT',
    synergyProfile: 'SUBTLE_DISTRIBUTED',
    defaultTargetRole: 'MID',
    recommendedEnemyTargetRole: 'MID',
    samplePicksBlue: [
      { championId: 'Renekton', role: 'TOP' },
      { championId: 'Sejuani', role: 'JUNGLE' },
      { championId: 'Sivir', role: 'ADC' }
    ],
    samplePicksRed: [
      { championId: 'Akshan', role: 'TOP' },
      { championId: 'Vi', role: 'JUNGLE' },
      { championId: 'Cassiopeia', role: 'MID' }
    ],
    bansA: ['Vex', 'Darius', 'Fiora', 'Lulu', 'Braum'],
    bansB: ['Yasuo', 'Yone', 'Malphite', 'Alistar', 'Rell'],
    goalTemplate: (targetRole, enemyTarget) =>
      enemyTarget
        ? `Asegura un counter en ${targetRole} con herramientas mecánicas efectivas contra ${enemyTarget.championId} (${enemyTarget.role}) sin comprometer el 5v5.`
        : `Identifica la mecánica dominante del rival y respóndela desde ${targetRole}.`
  }
];

const ARCHETYPE_ALIAS_MAP: Record<string, string> = {
  'wombo-combo': 'front-to-back',
  'poke-siege': 'poke-vs-engage',
  'off-meta-counter': 'mechanical-counterplay'
};

export function resolveCanonicalArchetype(archetypeId?: string): CanonicalScenarioArchetype {
  if (!archetypeId) return CANONICAL_SCENARIO_ARCHETYPES[0];
  const lower = archetypeId.toLowerCase().trim();
  const mappedId = ARCHETYPE_ALIAS_MAP[lower] || lower;
  return CANONICAL_SCENARIO_ARCHETYPES.find(a => a.id === mappedId) || CANONICAL_SCENARIO_ARCHETYPES[CANONICAL_SCENARIO_ARCHETYPES.length - 1];
}

/**
 * Parses the role demanded by a scenario's tactical objective.
 * Inspects both English and Spanish phrasing without hardcoded champion checks.
 */
export function extractRoleFromObjective(goal?: string): Role | null {
  if (!goal || typeof goal !== 'string') return null;
  const text = goal
    .toLowerCase()
    .replace(/\b(?:early|mid|late)[-\s]+game\b/g, ' ')
    .replace(/\btop[-\s]+(?:priority|tier|level)\b/g, ' ');

  // Check explicit role mentions (matching word boundaries)
  if (
    /\b(mid|middle|mid\s*lane|carril\s*central)\s+(?:lane\s+)?counter\b/i.test(text) ||
    /\bcounter\s+(?:en\s+|for\s+|in\s+|para\s+)?(?:the\s+)?(mid|middle|carril\s*central)\b/i.test(text) ||
    /\b(?:pick|lock in|select|draft|choose|selecciona|asegura|en|para|desde)\s+(?:a|an|un|una)?\s*[^,.]*?\b(mid|middle|mid\s*laner|carril\s*central)\b/i.test(text) ||
    /\b(mid\s*lane|carril\s*central|\bmid(?!\s*[-]?\s*game\b))\b/i.test(text)
  ) {
    return 'MID';
  }

  if (
    /\b(top|top\s*lane|carril\s*superior)\s+(?:lane\s+)?counter\b/i.test(text) ||
    /\bcounter\s+(?:en\s+|for\s+|in\s+|para\s+)?(?:the\s+)?(top|carril\s*superior)\b/i.test(text) ||
    /\b(?:pick|lock in|select|draft|choose|selecciona|asegura|en|para|desde)\s+(?:a|an|un|una)?\s*[^,.]*?\b(top|top\s*laner|carril\s*superior)\b/i.test(text) ||
    /\b(top\s*lane|carril\s*superior|\btop\b)\b/i.test(text)
  ) {
    return 'TOP';
  }

  if (
    /\b(jungle|jungler|jg|jungla|junglero)\s+(?:lane\s+)?counter\b/i.test(text) ||
    /\bcounter\s+(?:en\s+|for\s+|in\s+|para\s+)?(?:the\s+)?(jungle|jungla)\b/i.test(text) ||
    /\b(?:pick|lock in|select|draft|choose|selecciona|asegura|en|para|desde)\s+(?:a|an|un|una)?\s*[^,.]*?\b(jungle|jungler|jungla|junglero)\b/i.test(text) ||
    /\b(jungle|jungla)\b/i.test(text)
  ) {
    return 'JUNGLE';
  }

  if (
    /\b(adc|bot\s*lane|bottom\s*lane|bot\s*carry|marksman|tirador|carril\s*inferior)\s+(?:lane\s+)?counter\b/i.test(text) ||
    /\bcounter\s+(?:en\s+|for\s+|in\s+|para\s+)?(?:the\s+)?(adc|bot|carril\s*inferior)\b/i.test(text) ||
    /\b(?:pick|lock in|select|draft|choose|selecciona|asegura|en|para|desde)\s+(?:a|an|un|una)?\s*[^,.]*?\b(adc|marksman|tirador|bot\s*laner)\b/i.test(text) ||
    /\b(adc|bot\s*carry|marksman|tirador)\b/i.test(text)
  ) {
    return 'ADC';
  }

  if (
    /\b(support|supp|soporte)\s+(?:lane\s+)?counter\b/i.test(text) ||
    /\bcounter\s+(?:en\s+|for\s+|in\s+|para\s+)?(?:the\s+)?(support|supp|soporte)\b/i.test(text) ||
    /\b(?:pick|lock in|select|draft|choose|selecciona|asegura|en|para|desde)\s+(?:a|an|un|una)?\s*[^,.]*?\b(support|supp|soporte)\b/i.test(text) ||
    /\b(support|soporte)\b/i.test(text)
  ) {
    return 'SUPPORT';
  }

  return null;
}

/**
 * Extracts an explicit enemy target mentioned in the objective and validates it against actual enemy picks.
 */
export function extractEnemyTargetFromObjective(
  goal: string,
  enemyPicks: { championId: string; role: Role }[]
): { championId: string; role: Role } | null {
  if (!goal || !enemyPicks || enemyPicks.length === 0) return null;
  const text = goal.toLowerCase();

  for (const pick of enemyPicks) {
    if (!pick.championId) continue;
    const champIdLower = pick.championId.toLowerCase();
    const champObj = OFFICIAL_173_CHAMPIONS.find(c => c.id.toLowerCase() === champIdLower);
    const champNameLower = champObj?.name?.toLowerCase() || champIdLower;

    const escapedId = champIdLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedName = champNameLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b(${escapedId}|${escapedName})\\b`, 'i');
    if (regex.test(text)) {
      return { championId: pick.championId, role: pick.role };
    }
  }

  return null;
}

/**
 * Deterministically checks if a candidate's reasoning references a non-lane enemy as a direct lane opponent.
 */
export function validateCandidateMatchupExplanation(
  rec: BuilderRecommendation,
  candidateRole: Role,
  enemyPicks: { championId: string; role: Role }[]
): { isValid: boolean; error?: string } {
  if (!rec.reasoning && !rec.countersWhat) {
    return { isValid: true };
  }

  const combinedExplanation = `${rec.reasoning || ''} ${rec.countersWhat || ''}`.toLowerCase();
  const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const directLaneMatchupPrefixes = [
    'dealing with (?:the )?enemy',
    'counters?',
    'laning against',
    'lane matchup against',
    'lane counter (?:to|against)',
    'frena a',
    'enfrentar a',
    'contra',
    'matchup en l[íi]nea (?:contra|frente a)',
    'le gana la l[íi]nea a',
    'enfrentamiento directo contra',
  ];
  const prefixUnion = `(?:${directLaneMatchupPrefixes.join('|')})`;

  for (const enemy of enemyPicks) {
    if (!enemy.championId || enemy.role === candidateRole) continue;

    const enemyName = enemy.championId.toLowerCase();
    const champObj = OFFICIAL_173_CHAMPIONS.find(c => c.id.toLowerCase() === enemyName);
    const displayName = champObj?.name?.toLowerCase() || enemyName;
    const enemyTokens = Array.from(new Set([enemyName, displayName])).map(escapeRegex);
    const enemyGroup = `(?:${enemyTokens.join('|')})`;

    const directPattern = new RegExp(`${prefixUnion}\\s+${enemyGroup}(?:\\s+en\\s+(?:top|jungle|mid|adc|bot|support)|\\s+in\\s+lane|\\b|$)`, 'i');
    if (directPattern.test(combinedExplanation)) {
      return {
        isValid: false,
        error: `La recomendación para ${rec.championId} (${candidateRole}) razona contra ${enemy.championId} (${enemy.role}) como si fuera su matchup directo de carril.`
      };
    }

    const otherRoles = ALL_ROLES.filter(r => r !== candidateRole).map(r => r === 'ADC' ? '(?:adc|bot)' : r.toLowerCase());
    const crossLanePattern = new RegExp(`(?:^|[^a-z0-9])${enemyGroup}\\s+(?:en\\s+)?(?:${otherRoles.join('|')})\\b`, 'i');
    if (crossLanePattern.test(combinedExplanation) && !combinedExplanation.includes('teamfight') && !combinedExplanation.includes('5v5') && !combinedExplanation.includes('pelea')) {
      return {
        isValid: false,
        error: `La recomendación para ${rec.championId} (${candidateRole}) cita a ${enemy.championId} (${enemy.role}) en su explicación sin contextualizarlo como interacción 5v5.`
      };
    }
  }

  return { isValid: true };
}

/**
 * Comprehensive Deterministic Scenario Validation Engine.
 * Validates:
 * 1. Objective compatibility with draft state (Rule 1).
 * 2. Unequivocal enemy target matching slot.role (Rule 2 & 4).
 * 3. Matchup consistency in candidate picks and explanations (Rule 3 & 6).
 * 4. Zero duplicate champions or out-of-roster IDs across picks & bans.
 * 5. Hidden-role integrity: non-flex counter scenarios require confirmed lane target.
 */
export function validateScenarioConsistency(
  scenario: DraftScenario,
  recommendations?: BuilderRecommendation[]
): ScenarioValidationResult {
  const errors: string[] = [];

  if (!scenario || !scenario.initialState) {
    return {
      isValid: false,
      errors: ['El escenario carece de initialState o es nulo.']
    };
  }

  const is = scenario.initialState;
  const playerSide: Side = is.currentTurn || scenario.playerSide || 'BLUE';
  const enemySide: Side = playerSide === 'BLUE' ? 'RED' : 'BLUE';

  const userPicks = (playerSide === 'BLUE' ? is.bluePicks : is.redPicks) || [];
  const enemyPicks = (playerSide === 'BLUE' ? is.redPicks : is.bluePicks) || [];

  // Duplicate & Roster checks across board
  const validIds = new Set(OFFICIAL_173_CHAMPIONS.map(c => c.id.toLowerCase()));
  const seenBoardChamps = new Set<string>();
  const registerBoardChamp = (rawId: string | undefined, label: string) => {
    if (!rawId) return;
    const lower = rawId.toLowerCase();
    if (!validIds.has(lower)) {
      errors.push(`Campeón inválido fuera del roster oficial de 173 en ${label}: ${rawId}`);
    }
    if (seenBoardChamps.has(lower)) {
      errors.push(`Campeón duplicado en el tablero (${label}): ${rawId}`);
    }
    seenBoardChamps.add(lower);
  };
  (is.bluePicks || []).forEach(p => registerBoardChamp(p?.championId, 'bluePicks'));
  (is.redPicks || []).forEach(p => registerBoardChamp(p?.championId, 'redPicks'));
  (is.blueBans || []).forEach(b => registerBoardChamp(b, 'blueBans'));
  (is.redBans || []).forEach(b => registerBoardChamp(b, 'redBans'));

  // Unique role check per side
  const checkDuplicateRoles = (picks: { championId: string; role: Role }[], sideName: Side) => {
    const rolesSeen = new Set<Role>();
    for (const p of picks) {
      if (!p?.role) continue;
      if (rolesSeen.has(p.role)) {
        errors.push(`Rol duplicado en ${sideName}: ${p.role}`);
      }
      rolesSeen.add(p.role);
    }
  };
  checkDuplicateRoles(is.bluePicks || [], 'BLUE');
  checkDuplicateRoles(is.redPicks || [], 'RED');

  // 1. Identify Target Role from Scenario Metadata or Objective
  const explicitRole = scenario.targetRole;
  const inferredRole = extractRoleFromObjective(scenario.goal);
  const targetRole = explicitRole || inferredRole;

  if (explicitRole && inferredRole && explicitRole !== inferredRole) {
    errors.push(
      `Regla 1 y 4 violadas: targetRole (${explicitRole}) contradice el rol mencionado en el objetivo (${inferredRole}).`
    );
  }

  // 2. Rule 1: The objective MUST be compatible with the draft state
  const isPickTurn = scenario.decisionType === 'PICK' || (scenario.targetTurnIndex !== undefined && [6, 7, 8, 9, 10, 11, 16, 17, 18, 19].includes(scenario.targetTurnIndex));

  if (isPickTurn && targetRole) {
    const userOccupiedSlot = userPicks.find(p => p.role === targetRole && Boolean(p.championId));
    if (userOccupiedSlot) {
      errors.push(
        `Regla 1 violada: El objetivo exige counter/pick en ${targetRole}, pero ${playerSide} ya tiene ${userOccupiedSlot.championId} bloqueado en ${targetRole}.`
      );
    }
  }

  // 3. Rule 2 & 4: The target of the scenario must be unequivocal & slot.role is authority
  const goalLower = (scenario.goal || '').toLowerCase();
  const claimsEnemyPocketPick = /pocket\s*pick|unconventional\s*pocket|lane\s*counter|counter\s*directo|neutralizar\s*a/i.test(goalLower);
  const isFlexAmbiguityScenario =
    scenario.archetype === 'flex-ambiguity' ||
    scenario.draftComplexity?.decisionClarity === 'FLEX_UNCERTAINTY';

  if (targetRole && claimsEnemyPocketPick && !isFlexAmbiguityScenario) {
    const enemyInRole = enemyPicks.find(p => p.role === targetRole && Boolean(p.championId));
    if (!enemyInRole) {
      errors.push(
        `Regla 2 violada: El escenario afirma la existencia de un pocket pick / target en ${targetRole}, pero el equipo ${enemySide} no tiene ningún campeón en ${targetRole}.`
      );
    }
  }

  // Check explicit targetEnemyChampionId / targetEnemyRole coherence
  if (scenario.targetEnemyChampionId) {
    const actualEnemySlot = enemyPicks.find(
      p => p.championId?.toLowerCase() === scenario.targetEnemyChampionId!.toLowerCase()
    );
    if (!actualEnemySlot) {
      errors.push(
        `Regla 2 violada: targetEnemyChampionId (${scenario.targetEnemyChampionId}) no está presente en las selecciones de ${enemySide}.`
      );
    } else if (scenario.targetEnemyRole && actualEnemySlot.role !== scenario.targetEnemyRole) {
      errors.push(
        `Regla 4 violada: targetEnemyRole (${scenario.targetEnemyRole}) no coincide con slot.role real (${actualEnemySlot.role}) de ${actualEnemySlot.championId}.`
      );
    }
  }

  // If a specific enemy champion is named in the goal, verify their slot.role matches
  const enemyTarget = extractEnemyTargetFromObjective(scenario.goal, enemyPicks);
  if (enemyTarget && targetRole && enemyTarget.role !== targetRole && claimsEnemyPocketPick) {
    errors.push(
      `Regla 2 y 4 violadas: El objetivo define como target a ${enemyTarget.championId} (${enemyTarget.role}) para una selección en ${targetRole}. slot.role (${enemyTarget.role}) no coincide con el rol objetivo (${targetRole}).`
    );
  }

  // 4. Rule 3, 5 & 6: Candidate Recommendations Validation
  if (recommendations && recommendations.length > 0 && targetRole) {
    for (const rec of recommendations) {
      const matchCheck = validateCandidateMatchupExplanation(rec, targetRole, enemyPicks);
      if (!matchCheck.isValid && matchCheck.error) {
        errors.push(matchCheck.error);
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    inferredTargetRole: targetRole,
    inferredEnemyTarget: enemyTarget
  };
}

/**
 * Deterministically repairs a scenario when possible or generates a structurally valid replacement.
 */
export function ensureScenarioConsistency(
  scenario: DraftScenario,
  allChampions: Champion[]
): DraftScenario {
  const validation = validateScenarioConsistency(scenario);
  if (validation.isValid) {
    return scenario;
  }

  console.warn(`[ScenarioConsistency] Inconsistent scenario detected (${validation.errors.join('; ')}). Applying deterministic structural alignment.`);

  const repaired = JSON.parse(JSON.stringify(scenario)) as DraftScenario;
  const is = repaired.initialState;
  const playerSide = is.currentTurn || repaired.playerSide || 'BLUE';
  const userPicks = playerSide === 'BLUE' ? is.bluePicks : is.redPicks;
  const enemyPicks = playerSide === 'BLUE' ? is.redPicks : is.bluePicks;

  const isBanTurn = repaired.decisionType === 'BAN' ||
    (repaired.targetTurnIndex !== undefined && DRAFT_ORDER[repaired.targetTurnIndex]?.type === 'BAN');

  const occupiedUserRoles = new Set((userPicks || []).filter(p => Boolean(p.championId)).map(p => p.role));
  const openUserRoles = ALL_ROLES.filter(r => !occupiedUserRoles.has(r));
  const lockedEnemySlots = (enemyPicks || []).filter(p => Boolean(p.championId));

  if (!isBanTurn) {
    let coherentRole = openUserRoles.find(r => lockedEnemySlots.some(e => e.role === r));
    if (!coherentRole && openUserRoles.length > 0) {
      coherentRole = openUserRoles[0];
    }

    if (coherentRole) {
      repaired.targetRole = coherentRole;
      const arch = resolveCanonicalArchetype(repaired.archetype);
      const enemyCounterpart = !arch.hideEnemyRoles ? lockedEnemySlots.find(e => e.role === coherentRole) : undefined;

      if (enemyCounterpart) {
        repaired.targetEnemyRole = coherentRole;
        repaired.targetEnemyChampionId = enemyCounterpart.championId;
        repaired.goal = arch.goalTemplate(coherentRole, enemyCounterpart);
      } else {
        repaired.targetEnemyRole = undefined;
        repaired.targetEnemyChampionId = undefined;
        repaired.goal = arch.goalTemplate(coherentRole, null);
      }
    }
  } else {
    repaired.targetRole = undefined;
    repaired.targetEnemyRole = undefined;
    repaired.targetEnemyChampionId = undefined;
  }

  const secondCheck = validateScenarioConsistency(repaired);
  if (secondCheck.isValid) {
    return repaired;
  }

  return createPristineTacticalScenario(
    allChampions,
    playerSide,
    repaired.archetype || 'mechanical-counterplay',
    repaired.decisionType,
    repaired.decisionPhase,
    repaired.targetTurnIndex
  );
}

/**
 * Creates a 100% verified, structurally guaranteed scenario for any of the 15 canonical archetypes.
 */
export function createPristineTacticalScenario(
  allChampions: Champion[],
  playerSide: Side = 'BLUE',
  archetypeId: string = 'mechanical-counterplay',
  decisionType?: TurnType,
  decisionPhase?: 'EARLY' | 'MID' | 'LATE',
  explicitTurnIndex?: number
): DraftScenario {
  const effectiveChamps = (allChampions && allChampions.length > 0) ? allChampions : OFFICIAL_173_CHAMPIONS;
  const arch = resolveCanonicalArchetype(archetypeId);
  const finalDecisionType: TurnType = decisionType || 'PICK';

  // Pick a turn index matching playerSide + decisionType + phase from official DRAFT_ORDER
  let targetTurnIndex = explicitTurnIndex;
  if (targetTurnIndex === undefined || !DRAFT_ORDER[targetTurnIndex]) {
    const matchingTurns = DRAFT_ORDER
      .map((t, idx) => ({ ...t, idx }))
      .filter(t => t.side === playerSide && t.type === finalDecisionType && (
        finalDecisionType === 'BAN'
          ? (decisionPhase === 'EARLY' ? t.idx <= 5 : (decisionPhase === 'MID' || decisionPhase === 'LATE' ? t.idx >= 12 : true))
          : (decisionPhase === 'EARLY'
              ? t.idx >= 6 && t.idx <= 8
              : decisionPhase === 'MID'
                ? t.idx >= 9 && t.idx <= 11
                : decisionPhase === 'LATE'
                  ? t.idx >= 16
                  : t.idx >= 9)
      ));
    targetTurnIndex = matchingTurns.length > 0
      ? matchingTurns[Math.floor(matchingTurns.length / 2)].idx
      : (finalDecisionType === 'BAN' ? (playerSide === 'BLUE' ? 13 : 12) : (playerSide === 'BLUE' ? 9 : 8));
  }

  const priorTurns = DRAFT_ORDER.slice(0, targetTurnIndex);
  const expectedBlueBans = priorTurns.filter(t => t.side === 'BLUE' && t.type === 'BAN').length;
  const expectedRedBans = priorTurns.filter(t => t.side === 'RED' && t.type === 'BAN').length;
  const expectedBluePicks = priorTurns.filter(t => t.side === 'BLUE' && t.type === 'PICK').length;
  const expectedRedPicks = priorTurns.filter(t => t.side === 'RED' && t.type === 'PICK').length;

  const isBlue = playerSide === 'BLUE';
  const used = new Set<string>();
  const validMap = new Map<string, string>();
  effectiveChamps.forEach(c => validMap.set(c.id.toLowerCase(), c.id));

  const baseSeed = Array.from(arch.id).reduce((acc, ch) => acc + ch.charCodeAt(0), 0) + targetTurnIndex * 7;

  const claimChamp = (preferredId?: string): string => {
    if (preferredId) {
      const canonical = validMap.get(preferredId.toLowerCase());
      if (canonical && !used.has(canonical.toLowerCase())) {
        used.add(canonical.toLowerCase());
        return canonical;
      }
    }
    const open = effectiveChamps.filter(c => !used.has(c.id.toLowerCase()));
    const chosen = open.length > 0 ? open[baseSeed % open.length].id : 'Garen';
    used.add(chosen.toLowerCase());
    return chosen;
  };

  const claimChampForRole = (targetRole: Role, slotOffset: number): string => {
    const seed = baseSeed + slotOffset * 13 + ALL_ROLES.indexOf(targetRole) * 5;
    const primaryPool = effectiveChamps.filter(c => {
      if (used.has(c.id.toLowerCase())) return false;
      const prof = getChampionRoleProfile(c.id, c.tags);
      return prof.primaryRole === targetRole;
    });
    if (primaryPool.length > 0) {
      const chosen = primaryPool[seed % primaryPool.length];
      used.add(chosen.id.toLowerCase());
      return chosen.id;
    }
    const viablePool = effectiveChamps.filter(c => {
      if (used.has(c.id.toLowerCase())) return false;
      const prof = getChampionRoleProfile(c.id, c.tags);
      const assess = getRoleViabilityAssessment(c.id, targetRole, c.tags);
      return prof.plausibleRoles.includes(targetRole) && (assess.tier === 'VIABLE_FLEX' || assess.empiricalShare >= 0.1);
    });
    if (viablePool.length > 0) {
      const chosen = viablePool[seed % viablePool.length];
      used.add(chosen.id.toLowerCase());
      return chosen.id;
    }
    return claimChamp();
  };

  const assignUniqueRoles = (
    preferred: { championId: string; role: Role }[],
    count: number,
    reservedOpenRole?: Role
  ): { championId: string; role: Role }[] => {
    const out: { championId: string; role: Role }[] = [];
    const rolesTaken = new Set<Role>();
    for (const p of preferred) {
      if (out.length >= count) break;
      if (reservedOpenRole && p.role === reservedOpenRole) continue;
      if (rolesTaken.has(p.role)) continue;
      out.push({ championId: claimChamp(p.championId), role: p.role });
      rolesTaken.add(p.role);
    }
    while (out.length < count) {
      const openRole = ALL_ROLES.find(r => !rolesTaken.has(r) && r !== reservedOpenRole)
        || ALL_ROLES.find(r => !rolesTaken.has(r))
        || 'MID';
      out.push({ championId: claimChampForRole(openRole, out.length), role: openRole });
      rolesTaken.add(openRole);
    }
    return out;
  };

  const targetRoleForPick: Role | undefined = finalDecisionType === 'PICK' ? arch.defaultTargetRole : undefined;

  // Treat samplePicksBlue as the canonical user-team template and samplePicksRed as the canonical opponent-team template,
  // preserving puzzle symmetry and ensuring recommendedEnemyTargetRole exists on enemy side for both BLUE and RED playerSide.
  const userTemplate = arch.samplePicksBlue;
  const enemyTemplate = arch.samplePicksRed;

  const userPicksAssigned = assignUniqueRoles(userTemplate, isBlue ? expectedBluePicks : expectedRedPicks, targetRoleForPick);
  const enemyPicksAssigned = assignUniqueRoles(enemyTemplate, isBlue ? expectedRedPicks : expectedBluePicks);

  const bluePicks = isBlue ? userPicksAssigned : enemyPicksAssigned;
  const redPicks = isBlue ? enemyPicksAssigned : userPicksAssigned;

  const blueBans: string[] = [];
  for (const b of arch.bansA) {
    if (blueBans.length >= expectedBlueBans) break;
    blueBans.push(claimChamp(b));
  }
  while (blueBans.length < expectedBlueBans) blueBans.push(claimChamp());

  const redBans: string[] = [];
  for (const b of arch.bansB) {
    if (redBans.length >= expectedRedBans) break;
    redBans.push(claimChamp(b));
  }
  while (redBans.length < expectedRedBans) redBans.push(claimChamp());

  const enemyPicks = isBlue ? redPicks : bluePicks;
  const enemyTarget = (!arch.hideEnemyRoles && targetRoleForPick)
    ? enemyPicks.find(p => p.role === targetRoleForPick) || null
    : null;

  const computedPhase: 'EARLY' | 'MID' | 'LATE' =
    decisionPhase || (targetTurnIndex <= 8 ? 'EARLY' : targetTurnIndex <= 15 ? 'MID' : 'LATE');

  const goal = finalDecisionType === 'BAN'
    ? (computedPhase === 'EARLY'
        ? `Ban preventivo de Fase 1: niega una pieza prioritaria para proteger tu estrategia (${arch.dilemma}).`
        : `Target ban de Fase 2: restringe los carriles abiertos del rival o corta amenazas directas (${arch.dilemma}).`)
    : arch.goalTemplate(targetRoleForPick || arch.defaultTargetRole, enemyTarget);

  return {
    id: `pristine-${arch.id}-${playerSide}-T${targetTurnIndex}`,
    archetype: arch.id,
    title: arch.title,
    description: arch.theme,
    draftComplexity: {
      decisionClarity: arch.decisionClarity,
      synergyProfile: arch.synergyProfile,
      tacticalDilemma: arch.dilemma
    },
    goal,
    decisionType: finalDecisionType,
    decisionPhase: computedPhase,
    targetTurnIndex,
    targetRole: targetRoleForPick,
    targetEnemyRole: enemyTarget?.role,
    targetEnemyChampionId: enemyTarget?.championId,
    hideEnemyRoles: Boolean(arch.hideEnemyRoles),
    playerSide,
    initialState: {
      bluePicks,
      redPicks,
      blueBans,
      redBans,
      currentTurn: playerSide
    }
  };
}
