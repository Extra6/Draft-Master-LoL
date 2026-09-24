/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion } from '../types';
import { RelationCategory, RelationDetails } from './relationshipEngine';
import { getChampionCapabilities } from './championCapabilities';

interface DynamicRelationResult {
  category: RelationCategory;
  intensity: number; // 1-5 (calibrated: 1-2 minor/situational, 3 relevant, 4 highly relevant, 5 exceptional)
  description: string;
  advantagedChampId?: string;
}

/**
 * Normalizes champion IDs to canonical format
 */
function normalizeId(id?: string): string {
  if (!id) return '';
  return id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/**
 * Dynamic Kit & Mechanics Evaluator.
 * Analyzes mechanical interactions between champions with strategic prudence.
 * 
 * CORE PRINCIPLES:
 * 1. A favorable tool interaction (e.g. Spell Shield vs Hook) does NOT equal an automatic global victory.
 * 2. Counterplay is explicitly identified for the opposing champion in every major interaction.
 * 3. Intensity is calibrated realistically:
 *    - 1-2: Minor or situational influence
 *    - 3: Relevant tactical interaction
 *    - 4: Highly relevant, draft-defining interaction
 *    - 5: Exceptionally decisive interaction (rare, e.g. multi-target wombo)
 * 4. Strictly separates MATCHUP, SYNERGY, THREAT, and WIN CONDITION.
 * 5. Returns null (NONE) when champions have no relevant mechanical connection.
 */
export function evaluateDynamicKitRelation(champA: Champion, champB: Champion): RelationDetails | null {
  if (!champA || !champB || champA.id === champB.id) {
    return null;
  }

  const idA = normalizeId(champA.id);
  const idB = normalizeId(champB.id);

  // Check bilateral mechanical analyzers
  const dynamicMatch = 
    analyzeSpecificKitMatchup(champA, champB, idA, idB) ||
    analyzeSpecificKitSynergy(champA, champB, idA, idB) ||
    analyzeSpecificKitThreat(champA, champB, idA, idB) ||
    analyzeGeneralizedMechanics(champA, champB, idA, idB);

  if (dynamicMatch) {
    return {
      type: dynamicMatch.category === 'SYNERGY' ? 'SYNERGY' : 'COUNTER',
      category: dynamicMatch.category,
      intensity: dynamicMatch.intensity,
      description: dynamicMatch.description,
      advantagedChampId: dynamicMatch.advantagedChampId
    };
  }

  return null;
}

/**
 * 1. Specific Kit Matchups (Direct lane, trade patterns, cooldowns, counters)
 * Evaluated with counterplay on both sides and realistic intensities.
 */
function analyzeSpecificKitMatchup(
  champA: Champion,
  champB: Champion,
  idA: string,
  idB: string
): DynamicRelationResult | null {
  const isPair = (x: string, y: string) => (idA === x && idB === y) || (idA === y && idB === x);

  // Warwick vs Vladimir
  if (isPair('warwick', 'vladimir')) {
    const vlad = idA === 'vladimir' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: vlad.id,
      intensity: 3,
      description: 'Ventaja de rango y escalado: Vladimir puede castigar a Warwick con Transfusion (Q) fuera del alcance cuerpo a cuerpo y usar Sanguine Pool (W) para esquivar all-ins o Infinite Duress (R). No obstante, Warwick mantiene fuerte sustain temprano y puede dominar intercambios antes del nivel 6 si logra congelar la oleada cerca de su torre.'
    };
  }

  // Kled vs Gwen
  if (isPair('kled', 'gwen')) {
    const kled = idA === 'kled' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: kled.id,
      intensity: 3,
      description: 'Presión de all-in temprano: Bear Trap on a Rope (Q) de Kled aplica heridas graves y jala a Gwen al combate cuerpo a cuerpo superando Hallowed Mist (W). Sin embargo, Gwen escala fuertemente con daño porcentual (Snip Snip) contra la vida combinada de Kled y Skaarl si sobrevive la fase de líneas temprana.'
    };
  }

  // Illaoi vs Kennen
  if (isPair('illaoi', 'kennen')) {
    const kennen = idA === 'kennen' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: kennen.id,
      intensity: 3,
      description: 'Hostigamiento a distancia y movilidad: Kennen explota la falta de movilidad de Illaoi mediante ataques a distancia y velocidad de Lightning Rush (E) para evitar el alcance de Test of Spirit (E). Illaoi puede responder empujando la oleada agresivamente para forzar a Kennen a farmear bajo torre y castigar errores de posicionamiento.'
    };
  }

  // Urgot vs Kayle
  if (isPair('urgot', 'kayle')) {
    const urgot = idA === 'urgot' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: urgot.id,
      intensity: 3,
      description: 'Presión en niveles tempranos: Urgot castiga la forma cuerpo a cuerpo de Kayle previa al nivel 6 con Purge (W) y Disdain (E). No obstante, Kayle puede farmear seguro con Starfire Spellblade (E), y su Divine Judgment (R) puede anular la ejecución de Fear Beyond Death si reacciona a tiempo, superando a Urgot en el juego tardío.'
    };
  }

  // Quinn vs Sion
  if (isPair('quinn', 'sion')) {
    const quinn = idA === 'quinn' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: quinn.id,
      intensity: 3,
      description: 'Interrupción táctica de carga: Vault (E) de Quinn interrumpe la canalización de Decimating Smash (Q) de Sion y mantiene la distancia. Sin embargo, Sion puede mitigar el hostigamiento con Soul Furnace (W), soltar su Q temprano para ralentizarla, y escalar como primera línea con armadura si evita all-ins innecesarios.'
    };
  }

  // Singed vs Camille
  if (isPair('singed', 'camille')) {
    const camille = idA === 'camille' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: camille.id,
      intensity: 3,
      description: 'Confinamiento de movilidad: The Hextech Ultimatum (R) de Camille encierra a Singed e impide su kiteo y proxy farming, mientras Hookshot (E) corta distancias. Aun así, Singed puede neutralizar su iniciación temprana arrojándola con Fling (E) hacia Mega Adhesive (W) o castigar si Camille gasta su gancho agresivamente.'
    };
  }

  // Yorick vs Rumble
  if (isPair('yorick', 'rumble')) {
    const yorick = idA === 'yorick' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: yorick.id,
      intensity: 3,
      description: 'Encierro contra campeón sin desplazamiento: Dark Procession (W) de Yorick atrapa a Rumble, quien carece de dashes para salir de la jaula. Rumble compensa limpiando rápidamente a los ghouls con el daño cónico continuo de Flamespitter (Q) y ejerciendo fuerte presión de empuje en los primeros niveles.'
    };
  }

  // Briar vs Kindred
  if (isPair('briar', 'kindred')) {
    const kindred = idA === 'kindred' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: kindred.id,
      intensity: 3,
      description: 'Kiteo y anulación de remate: Kindred puede saltar muros con Dance of Arrows (Q) para romper la trayectoria fija de Blood Frenzy (W) de Briar, y Lamb\'s Respite (R) niega sus ejecuciones. Briar puede ganar escaramuzas si embosca desde visión oculta o conecta Chilling Scream (E) contra un muro.'
    };
  }

  // Bel'Veth vs Graves
  if (isPair('belveth', 'graves')) {
    const graves = idA === 'graves' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: graves.id,
      intensity: 3,
      description: 'Mitigación de daño físico continuo: True Grit (E) de Graves acumula armadura frente a los ataques rápidos de Bel\'Veth y Smoke Screen (W) entorpece sus embestidas. Sin embargo, Bel\'Veth puede dominar el duelo prolongado con escalado de daño verdadero (Royal Maelstrom) y velocidad de ataque si esquiva el burst inicial de Graves.'
    };
  }

  // Naafiri vs Lissandra
  if (isPair('naafiri', 'lissandra')) {
    const liss = idA === 'lissandra' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: liss.id,
      intensity: 4,
      description: 'Inmovilización de jauría y counter de zambullida: Ring of Frost (W) de Lissandra congela a Naafiri y a sus perros al abalanzarse con Hound\'s Pursuit (W), y Frozen Tomb (R) neutraliza su burst. Naafiri debe desgastar a distancia con Darkin Daggers (Q) y forzar los recursos de Lissandra antes de comprometerse al all-in.'
    };
  }

  // Cassiopeia vs Riven
  if (isPair('cassiopeia', 'riven')) {
    const cass = idA === 'cassiopeia' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: cass.id,
      intensity: 3,
      description: 'Herramienta de anclaje defensivo: Miasma (W) de Cassiopeia aplica anclaje que bloquea temporalmente los desplazamientos de Broken Wings y Valor de Riven. Sin embargo, Miasma tiene un largo enfriamiento (18-24s) y rango mínimo de lanzamiento; Riven puede esquivar Noxious Blast, esperar el final del charco o usar Flash para castigar la fragilidad de Cassiopeia.'
    };
  }

  // Sivir vs Blitzcrank
  if (isPair('sivir', 'blitzcrank')) {
    const sivir = idA === 'sivir' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: sivir.id,
      intensity: 3,
      description: 'Respuesta defensiva clave: Spell Shield (E) de Sivir permite bloquear Rocket Grab de Blitzcrank y recuperar maná. No obstante, Blitzcrank puede acercarse con Overdrive (W) y usar Power Fist (E) a melé para romper el escudo antes de tirar el gancho, o cambiar su foco hacia el soporte de Sivir mientras el escudo está en enfriamiento (24s).'
    };
  }

  // Quinn vs Sion (already defined above)

  // Yasuo vs Janna
  if (isPair('yasuo', 'janna')) {
    const yasuo = idA === 'yasuo' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: yasuo.id,
      intensity: 2,
      description: 'Bloqueo situacional de proyectiles: Wind Wall (W) de Yasuo intercepta los tornados de Howling Gale (Q) y Zephyr (W) de Janna. Sin embargo, Monsoon (R) de Janna no es un proyectil, expulsa a Yasuo de su rango de ataque y cura a sus aliados, permitiéndole desbaratar sus entradas si reserva su definitiva adecuadamente.'
    };
  }

  // Morgana vs Nautilus
  if (isPair('morgana', 'nautilus')) {
    const morg = idA === 'morgana' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: morg.id,
      intensity: 3,
      description: 'Inmunidad reactiva a cadenas de control: Black Shield (E) de Morgana niega Dredge Line (Q) y la inmovilización pasiva de Nautilus. No obstante, Depth Charge (R) de Nautilus aplica alto daño mágico que puede romper el escudo, y Nautilus puede cambiar el foco hacia el aliado no protegido aprovechando los altos enfriamientos de Morgana.'
    };
  }

  // Braum vs Ezreal
  if (isPair('braum', 'ezreal')) {
    const braum = idA === 'braum' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: braum.id,
      intensity: 2,
      description: 'Intercepción temporal de proyectiles: Unbreakable (E) de Braum absorbe los disparos de Mystic Shot (Q) y Trueshot Barrage (R) de Ezreal. Sin embargo, el escudo dura solo 3-4 segundos con 16s de enfriamiento, y Ezreal puede reposicionarse con Arcane Shift (E) para buscar ángulos libres y desgastarlo a distancia.'
    };
  }

  // Teemo vs Jax
  if (isPair('teemo', 'jax')) {
    const teemo = idA === 'teemo' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: teemo.id,
      intensity: 3,
      description: 'Ventaja en intercambios cortos: Blinding Dart (Q) de Teemo ciega los ataques básicos y potenciados de Jax en juego temprano. Aun así, Jax puede saltar con Leap Strike (Q), mitigar el daño de veneno con Counter Strike (E) y aturdir a Teemo, ganando el combate si sobrevive los 1.5-2 segundos de ceguera.'
    };
  }

  // Vayne vs Rammus
  if (isPair('vayne', 'rammus')) {
    const vayne = idA === 'vayne' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: vayne.id,
      intensity: 3,
      description: 'Duelo de doble filo: Silver Bolts (W) de Vayne inflige daño verdadero porcentual ignorando la armadura masiva de Rammus. Sin embargo, Frenzying Taunt (E) de Rammus obliga a Vayne a atacarlo activando Defensive Ball Curl (W) y Thornmail, lo que puede provocar que Vayne se autodestruya si no cuenta con fajín (QSS) o protección de su equipo.'
    };
  }

  // Gwen vs Ornn
  if (isPair('gwen', 'ornn')) {
    const gwen = idA === 'gwen' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: gwen.id,
      intensity: 3,
      description: 'Escalado y daño contra tanques: Snip Snip (Q) y A Thousand Cuts de Gwen perforan la alta vida de Ornn con daño verdadero y porcentual. Sin embargo, Ornn puede responder con fuerte daño temprano mediante quebradizo (Brittle) y Bellows Breath, debiendo buscar ventajas de carril antes de que Gwen complete sus objetos principales.'
    };
  }

  // Kindred vs Rengar
  if (isPair('kindred', 'rengar')) {
    const kindred = idA === 'kindred' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: kindred.id,
      intensity: 3,
      description: 'Respuesta ante asalto explosivo: Lamb\'s Respite (R) de Kindred impide que Rengar ejecute su asesinato súbito al mantener a todos con vida al 10%. Rengar puede contrarrestarlo emboscando desde arbustos para forzar la definitiva antes de gastar sus recursos principales o esperar a que el círculo termine para rematar.'
    };
  }

  // Gangplank vs Malphite
  if (isPair('gangplank', 'malphite')) {
    const gp = idA === 'gangplank' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: gp.id,
      intensity: 3,
      description: 'Purga de iniciación y daño verdadero: Remove Scurvy (W) de Gangplank disipa inmediatamente el derribo aéreo de Unstoppable Force (R) de Malphite y Trial by Fire inflige daño verdadero. Malphite mantiene presión temprana desgastando con Seismic Shard (Q) y acumulando armadura para mitigar los barriles de Gangplank.'
    };
  }

  return null;
}

/**
 * 2. Specific Kit Synergies (Concrete combos, terrain, CC chains, mechanics interactions)
 * Calibrated intensities: 3-4 for strong combos, 5 reserved only for exceptional wombos.
 */
function analyzeSpecificKitSynergy(
  champA: Champion,
  champB: Champion,
  idA: string,
  idB: string
): DynamicRelationResult | null {
  const isPair = (x: string, y: string) => (idA === x && idB === y) || (idA === y && idB === x);

  // Taliyah + Poppy
  if (isPair('taliyah', 'poppy')) {
    return {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Sinergia de terreno y desplazamiento forzado: Heroic Charge (E) de Poppy puede estampar rivales contra el muro de Weaver\'s Wall (R) de Taliyah para aturdimientos, y los empujones de Poppy detonan las minas de Unraveled Earth (E) de Taliyah causando daño adicional en peleas de río.'
    };
  }

  // Ivern + Rengar
  if (isPair('ivern', 'rengar')) {
    return {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Sinergia de maleza artificial: Brushmaker (W) de Ivern genera arbustos en cualquier zona del mapa, permitiendo a Rengar activar continuamente su pasiva Unseen Predator para saltar sobre objetivos sin depender de la vegetación natural del terreno.'
    };
  }

  // Kindred + Renata Glasc
  if (isPair('kindred', 'renataglasc') || isPair('kindred', 'renata')) {
    return {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Cadena de supervivencia extendida: Lamb\'s Respite (R) de Kindred mantiene al equipo vivo a 10% de salud; al concluir la zona, Bailout (W) de Renata otorga una segunda ventana de combate y reinicio si un tirador es eliminado justo después.'
    };
  }

  // Neeko + Rell
  if (isPair('neeko', 'rell')) {
    return {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Combo de succión y aturdimiento en área: Magnet Storm (R) de Rell agrupa y retiene a la formación rival hacia un punto central, facilitando que Pop Blossom (R) de Neeko conecte sobre múltiples objetivos agrupados.'
    };
  }

  // Aurelion Sol + Jarvan IV
  if (isPair('aurelionsol', 'jarvaniv')) {
    return {
      category: 'SYNERGY',
      intensity: 3,
      description: 'Confinamiento en arena y zona de daño: Cataclysm (R) de Jarvan IV encierra a rivales sin movilidad en un cráter cerrado, habilitando a Aurelion Sol para descargar Singularity (E) y The Skies Descend (R). Enemigos con Flash o dashes pueden salir del cráter, requiriendo coordinación de tiempos.'
    };
  }

  // Bard + Tristana
  if (isPair('bard', 'tristana')) {
    return {
      category: 'SYNERGY',
      intensity: 3,
      description: 'Setup de estasis y desplazamiento a muro: Tempered Fate (R) de Bard congela objetivos permitiendo a Tristana colocarse agresivamente con Rocket Jump (W) o empujar con Buster Shot (R) hacia los proyectiles de Cosmic Binding (Q) de Bard para aturdimientos coordinados.'
    };
  }

  // Milio + Nilah
  if (isPair('milio', 'nilah')) {
    return {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Ampliación de rango y amplificación de escudos: Cozy Campfire (W) de Milio amplía el rango de ataque de Nilah superando su limitación de corto alcance, mientras Joy Unending de Nilah potencia las curaciones de Milio y Breath of Life (R) limpia CC para Apotheosis (R).'
    };
  }

  // Taric + Master Yi
  if (isPair('taric', 'masteryi')) {
    return {
      category: 'SYNERGY',
      intensity: 4,
      description: 'Sinergia de invulnerabilidad y aturdimiento anclado: Bastion (W) de Taric anclado a Master Yi canaliza Dazzle (E) directamente desde la posición de zambullida de Alpha Strike (Q), complementado por Cosmic Radiance (R) para proteger a Yi durante su ventana de daño sostenido.'
    };
  }

  return null;
}

/**
 * 3. Specific Kit Threats (Cross-team threats, flank vectors, lockdown vs priority targets)
 * Represents a tactical danger to respect, NOT an automatic loss. Always states counterplay!
 */
function analyzeSpecificKitThreat(
  champA: Champion,
  champB: Champion,
  idA: string,
  idB: string
): DynamicRelationResult | null {
  const isPair = (x: string, y: string) => (idA === x && idB === y) || (idA === y && idB === x);

  // Rengar vs Janna
  if (isPair('rengar', 'janna')) {
    const rengar = idA === 'rengar' ? champA : champB;
    return {
      category: 'THREAT',
      advantagedChampId: rengar.id,
      intensity: 3,
      description: 'Vector de asalto invisible: Thrill of the Hunt (R) de Rengar busca eliminar a Janna con daño explosivo sorpresivo. Janna puede responder reservando Howling Gale (Q) cargado en la trayectoria de salto para interrumpirlo en el aire y usando Monsoon (R) para expulsarlo y resetear la pelea.'
    };
  }

  // Blitzcrank vs Aphelios
  if (isPair('blitzcrank', 'aphelios')) {
    const blitz = idA === 'blitzcrank' ? champA : champB;
    return {
      category: 'THREAT',
      advantagedChampId: blitz.id,
      intensity: 4,
      description: 'Amenaza de gancho contra tirador inmóvil: Rocket Grab (Q) de Blitzcrank castiga severamente la falta de dashes de Aphelios. Aphelios debe contrarrestarlo manteniendo la cobertura de la oleada de súbditos, controlando visión en arbustos, aprovechando el rango de Calibrum y guardando Flash estrictamente para esquivar ganchos directos.'
    };
  }

  // Nocturne vs Seraphine
  if (isPair('nocturne', 'seraphine')) {
    const noc = idA === 'nocturne' ? champA : champB;
    return {
      category: 'THREAT',
      advantagedChampId: noc.id,
      intensity: 3,
      description: 'Aislamiento visual y zambullida directa: Paranoia (R) de Nocturne apaga la visión global dificultando que Seraphine alinee Encore (R), mientras Shroud of Darkness (W) puede bloquear su control de masas. Seraphine debe agruparse estrechamente con sus aliados, esperar a que el escudo de Nocturne sea roto por fuego aliado y considerar un Stopwatch/Zhonya temprano.'
    };
  }

  // Zac vs Jinx
  if (isPair('zac', 'jinx')) {
    const zac = idA === 'zac' ? champA : champB;
    return {
      category: 'THREAT',
      advantagedChampId: zac.id,
      intensity: 3,
      description: 'Iniciación de largo alcance desde niebla de guerra: Elastic Slingshot (E) de Zac permite atacar a Jinx desde ángulos no protegidos con visión. Jinx puede contrarrestarlo colocando Flame Chompers! (E) sobre el indicador de aterrizaje de Zac y manteniendo visión profunda en zonas de salto para reaccionar a tiempo.'
    };
  }

  // Malzahar vs Katarina
  if (isPair('malzahar', 'katarina')) {
    const malz = idA === 'malzahar' ? champA : champB;
    return {
      category: 'THREAT',
      advantagedChampId: malz.id,
      intensity: 4,
      description: 'Supresión directa contra canalización: Nether Grasp (R) de Malzahar corta de forma inmediata Death Lotus (R) de Katarina y detiene sus reinicios. Katarina debe jugar alrededor de esta amenaza demorando su entrada en pelea hasta que Malzahar gaste su definitiva en otro objetivo, rompiendo su escudo pasivo previamente o comprando Fajín de Mercurio (QSS).'
    };
  }

  // Poppy vs K'Sante
  if (isPair('poppy', 'ksante')) {
    const poppy = idA === 'poppy' ? champA : champB;
    return {
      category: 'THREAT',
      advantagedChampId: poppy.id,
      intensity: 3,
      description: 'Interrupción de desplazamientos clave: Steadfast Presence (W) de Poppy detiene las embestidas de Path Maker (W) y All Out (R) de K\'Sante. K\'Sante puede responder combatiendo con Ntofo Strikes (Q) y autoataques sin gastar sus desplazamientos hasta que el aura de 2.5 segundos de Poppy haya expirado.'
    };
  }

  return null;
}

/**
 * 4. Generalized Mechanics Matcher
 * Evaluates mechanical archetypes across the 173 champions (e.g. anti-dash, channeled ult interrupts, knockups + airborne)
 * WITHOUT generic boilerplate text. If no specific mechanical link fits, returns null.
 */
function analyzeGeneralizedMechanics(
  champA: Champion,
  champB: Champion,
  idA: string,
  idB: string
): DynamicRelationResult | null {
  const capA = getChampionCapabilities(champA.id);
  const capB = getChampionCapabilities(champB.id);

  // 1. Airborne providers for Yasuo Last Breath
  if ((idA === 'yasuo' && capB.crowdControl.hasKnockup) || (idB === 'yasuo' && capA.crowdControl.hasKnockup)) {
    const knockupChamp = idA === 'yasuo' ? champB : champA;
    return {
      category: 'SYNERGY',
      intensity: 4,
      description: `Habilitación de definitiva aérea: Los derribos aéreos de ${knockupChamp.name} proporcionan activación inmediata para Last Breath (R) de Yasuo, permitiéndole encadenar control masivo y penetración de armadura.`
    };
  }

  // 2. Channeled ultimates vs point-and-click suppression
  if ((capA.offensive.isChanneledUlt && capB.crowdControl.hasSuppression) || (capB.offensive.isChanneledUlt && capA.crowdControl.hasSuppression)) {
    const supp = capA.crowdControl.hasSuppression ? champA : champB;
    const chan = capA.offensive.isChanneledUlt ? champA : champB;
    return {
      category: 'THREAT',
      advantagedChampId: supp.id,
      intensity: 4,
      description: `Supresión directa contra canalización: El control de supresión de ${supp.name} corta inmediatamente la definitiva canalizada de ${chan.name}. El portador de la definitiva canalizada debe esperar a que la supresión sea usada en un aliado o adquirir Fajín de Mercurio (QSS).`
    };
  }

  // 3. Spell shield vs decisive hook/displacement
  if ((capA.defensive.hasSpellShield && capB.crowdControl.hasHook) || (capB.defensive.hasSpellShield && capA.crowdControl.hasHook)) {
    const shieldChamp = capA.defensive.hasSpellShield ? champA : champB;
    const hookChamp = capA.crowdControl.hasHook ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: shieldChamp.id,
      intensity: 3,
      description: `Inmunidad reactiva a iniciaciones: El escudo defensivo de ${shieldChamp.name} puede absorber el gancho de ${hookChamp.name}. No obstante, ${hookChamp.name} puede buscar iniciaciones a corta distancia para romper el escudo o cambiar de objetivo hacia un aliado desprotegido.`
    };
  }

  // 4. Attack-blocking or Blind vs auto-attack reliant hypercarries/bruisers
  if ((capA.defensive.hasBasicAttackImmunity && capB.offensive.isAutoAttackReliant) || (capB.defensive.hasBasicAttackImmunity && capA.offensive.isAutoAttackReliant)) {
    const denier = capA.defensive.hasBasicAttackImmunity ? champA : champB;
    const aaChamp = capA.offensive.isAutoAttackReliant ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: denier.id,
      intensity: 3,
      description: `Negación de autoataques: Las herramientas defensivas de ${denier.name} anulan temporalmente los ataques básicos de ${aaChamp.name}. El atacante puede responder extendiendo el combate una vez finalizada la ventana de bloqueo o desenganchando con movilidad.`
    };
  }

  // 5. Projectile wall / interception vs heavy projectile ultimates
  if ((capA.defensive.hasProjectileWall && capB.offensive.hasMajorProjectileUlt) || (capB.defensive.hasProjectileWall && capA.offensive.hasMajorProjectileUlt)) {
    const defender = capA.defensive.hasProjectileWall ? champA : champB;
    const projChamp = capA.offensive.hasMajorProjectileUlt ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: defender.id,
      intensity: 3,
      description: `Intercepción frontal de proyectiles: El muro defensivo de ${defender.name} puede bloquear la trayectoria de la definitiva de ${projChamp.name}. El lanzador debe esperar a que el muro sea consumido o buscar ángulos de flanqueo.`
    };
  }

  // 6. CC Immunity vs Banish to Realm (e.g. Olaf vs Mordekaiser)
  if ((capA.defensive.hasCCImmunity && capB.crowdControl.hasBanishToRealm) || (capB.defensive.hasCCImmunity && capA.crowdControl.hasBanishToRealm)) {
    const immuneChamp = capA.defensive.hasCCImmunity ? champA : champB;
    const realmChamp = capA.crowdControl.hasBanishToRealm ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: immuneChamp.id,
      intensity: 4,
      description: `Inmunidad ante confinamiento en reino: El estado imparable de ${immuneChamp.name} disipa o bloquea la absorción hacia Realm of Death de ${realmChamp.name}. ${realmChamp.name} debe esperar a que la inmunidad expire o forzar duelos cuando la habilidad esté en enfriamiento.`
    };
  }

  // 7. True Sight vs Stealth Shroud (e.g. Twisted Fate vs Akali)
  if ((capA.utility.hasTrueSight && capB.utility.hasStealth) || (capB.utility.hasTrueSight && capA.utility.hasStealth)) {
    const sightChamp = capA.utility.hasTrueSight ? champA : champB;
    const stealthChamp = capA.utility.hasStealth ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: sightChamp.id,
      intensity: 3,
      description: `Revelación de sigilo táctico: La visión verdadera de ${sightChamp.name} expone las zonas de ocultamiento de ${stealthChamp.name} durante escaramuzas. El usuario de sigilo debe demorar su entrada o posicionarse en los bordes de la pelea.`
    };
  }

  // 8. Invulnerability vs Delayed Burst / Execute (e.g. Kayle vs Zed)
  if ((capA.defensive.hasInvulnerability && capB.offensive.hasDelayedExecute) || (capB.defensive.hasInvulnerability && capA.offensive.hasDelayedExecute)) {
    const invulnChamp = capA.defensive.hasInvulnerability ? champA : champB;
    const burstChamp = capA.offensive.hasDelayedExecute ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: invulnChamp.id,
      intensity: 3,
      description: `Mitigación de ráfaga retardada: La invulnerabilidad de ${invulnChamp.name} absorbe la detonación acumulada del remate de ${burstChamp.name}. El asesino debe amagar entradas, desgastar previamente o forzar la definitiva antes de comprometer todos sus recursos.`
    };
  }

  // 9. Resistance Steal vs Inflated Resistance Supertank (e.g. Trundle vs Sejuani)
  if ((capA.offensive.hasResistanceSteal && capB.utility.inflatedResistancesTank) || (capB.offensive.hasResistanceSteal && capA.utility.inflatedResistancesTank)) {
    const stealChamp = capA.offensive.hasResistanceSteal ? champA : champB;
    const tankChamp = capA.utility.inflatedResistancesTank ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: stealChamp.id,
      intensity: 4,
      description: `Drenaje porcentual de defensas: La absorción de estadísticas de ${stealChamp.name} roba un porcentaje masivo de las resistencias de ${tankChamp.name}, debilitándolo gravemente. El tanque debe desenganchar con movilidad y evitar duelos estáticos prolongados.`
    };
  }

  // 10. Silence vs Linear Charge (e.g. Soraka vs Nunu)
  if ((capA.crowdControl.hasSilence && capB.mobility.hasLinearCharge) || (capB.crowdControl.hasSilence && capA.mobility.hasLinearCharge)) {
    const silenceChamp = capA.crowdControl.hasSilence ? champA : champB;
    const chargeChamp = capA.mobility.hasLinearCharge ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: silenceChamp.id,
      intensity: 3,
      description: `Interrupción de carga frontal: El silencio de ${silenceChamp.name} corta inmediatamente la aceleración y conducción de la embestida de ${chargeChamp.name}. El iniciador debe rodear la zona de control o esperar a que la habilidad defensiva sea gastada.`
    };
  }

  // 11. Perimeter Stun Cage vs Linear Charge (e.g. Veigar vs Hecarim)
  if ((capA.crowdControl.hasPerimeterStun && capB.mobility.hasLinearCharge) || (capB.crowdControl.hasPerimeterStun && capA.mobility.hasLinearCharge)) {
    const cageChamp = capA.crowdControl.hasPerimeterStun ? champA : champB;
    const chargeChamp = capA.mobility.hasLinearCharge ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: cageChamp.id,
      intensity: 3,
      description: `Barrera perimetral contra embestida: El perímetro de aturdimiento de ${cageChamp.name} frena en seco las carreras lineales de ${chargeChamp.name}. El campeón de embestida debe buscar ángulos de flanqueo con visión o esperar a que la jaula sea colocada.`
    };
  }

  // 12. Ally Rescue vs Suppression (e.g. Tahm Kench + Skarner / enemy)
  if ((capA.defensive.hasAllyRescue && capB.crowdControl.hasSuppression) || (capB.defensive.hasAllyRescue && capA.crowdControl.hasSuppression)) {
    const rescueChamp = capA.defensive.hasAllyRescue ? champA : champB;
    const suppChamp = capA.crowdControl.hasSuppression ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: rescueChamp.id,
      intensity: 4,
      description: `Rescate ante control terminal: La habilidad de absorción aliada de ${rescueChamp.name} permite extraer a un aliado atrapado por la supresión de ${suppChamp.name}, neutralizando el aislamiento. El supresor debe intentar aislar al protector primero.`
    };
  }

  // 13. Range Advantage in Lane (e.g. Caitlyn 650 vs Vayne 550 / short marksmen)
  if (!capA.isMelee && !capB.isMelee) {
    const rangeDiff = Math.abs(capA.attackRange - capB.attackRange);
    const higher = capA.attackRange > capB.attackRange ? champA : champB;
    const lower = capA.attackRange > capB.attackRange ? champB : champA;
    const capLower = capA.attackRange > capB.attackRange ? capB : capA;

    // Prudent filter: requires >= 100 range diff and short range carry (<= 500 or specifically Vayne 550 who lacks range tools)
    if (rangeDiff >= 100 && (capLower.attackRange <= 500 || idA === 'vayne' || idB === 'vayne')) {
      return {
        category: 'MATCHUP',
        advantagedChampId: higher.id,
        intensity: 3,
        description: `Ventaja de rango y presión de hostigamiento: El mayor alcance de ataques básicos de ${higher.name} (${Math.max(capA.attackRange, capB.attackRange)}) le permite desgastar y zonear a ${lower.name} (${Math.min(capA.attackRange, capB.attackRange)}) en fases tempranas. No obstante, ${lower.name} puede responder con all-in si ${higher.name} gasta sus recursos de desenganche.`
      };
    }
  }

  // 14. Grounding vs high-dash mobility
  if ((capA.crowdControl.hasGrounding && capB.mobility.dashIntensity === 'HIGH') || (capB.crowdControl.hasGrounding && capA.mobility.dashIntensity === 'HIGH')) {
    const grounder = capA.crowdControl.hasGrounding ? champA : champB;
    const dasher = capA.mobility.dashIntensity === 'HIGH' ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: grounder.id,
      intensity: 3,
      description: `Anclaje contra movilidad: La zona de anclaje (grounding) de ${grounder.name} bloquea temporalmente los desplazamientos de ${dasher.name}. El campeón móvil debe evitar pelear dentro de la zona y buscar castigar en cuanto la habilidad entre en enfriamiento.`
    };
  }

  // 15. Dash-heavy skirmishers vs Anti-dash grounding/interruption (Poppy)
  if ((idA === 'poppy' && capB.mobility.dashIntensity === 'HIGH') || (idB === 'poppy' && capA.mobility.dashIntensity === 'HIGH')) {
    const heavyDash = idA === 'poppy' ? champB : champA;
    return {
      category: 'MATCHUP',
      advantagedChampId: idA === 'poppy' ? champA.id : champB.id,
      intensity: 3,
      description: `Bloqueo de movilidad: Steadfast Presence (W) de Poppy detiene zambullidas de ${heavyDash.name}. El rival puede responder reservando sus dashes principales hasta que el aura de 2.5s termine.`
    };
  }

  // 16. Terrain generation + Wall stun collision (Synergy)
  if ((capA.utility.createsTerrain && capB.crowdControl.hasWallStun) || (capB.utility.createsTerrain && capA.crowdControl.hasWallStun)) {
    const creator = capA.utility.createsTerrain ? champA : champB;
    const stunner = capA.crowdControl.hasWallStun ? champA : champB;
    return {
      category: 'SYNERGY',
      intensity: 3,
      description: `Creación de muro para aturdimiento forzado: El terreno artificial creado por ${creator.name} proporciona superficies inmediatas para que ${stunner.name} estampe a los rivales y active su aturdimiento en campo abierto.`
    };
  }

  // 17. Area vortex / grouping into AOE wombo combo (Synergy)
  if (capA.offensive.hasAOEInitiation && capB.offensive.hasAOEInitiation && idA !== idB) {
    return {
      category: 'SYNERGY',
      intensity: 4,
      description: `Iniciación y daño concentrado en área: Las capacidades de control e impacto masivo de ${champA.name} y ${champB.name} se complementan en peleas agrupadas para ejecutar una cadena de daño en área letal.`
    };
  }

  // 18. Enchanter attack steroid with on-hit hypercarries (Synergy)
  if ((capA.utility.hasEnchanterSteroid && capB.offensive.isOnHitHypercarry) || (capB.utility.hasEnchanterSteroid && capA.offensive.isOnHitHypercarry)) {
    const ench = capA.utility.hasEnchanterSteroid ? champA : champB;
    const carry = capA.offensive.isOnHitHypercarry ? champA : champB;
    return {
      category: 'SYNERGY',
      intensity: 4,
      description: `Potenciación de ataques en ráfaga: Las mejoras de impacto y velocidad de ${ench.name} multiplican el daño al golpear de ${carry.name}, acelerando sus picos de eliminación de objetivos.`
    };
  }

  // 19. True damage tank busters vs colossal supertanks
  if (((capA.offensive.hasTrueDamage || capA.offensive.hasPercentMaxHp) && capB.utility.inflatedResistancesTank) || ((capB.offensive.hasTrueDamage || capB.offensive.hasPercentMaxHp) && capA.utility.inflatedResistancesTank)) {
    const buster = (capA.offensive.hasTrueDamage || capA.offensive.hasPercentMaxHp) ? champA : champB;
    const tank = capA.utility.inflatedResistancesTank ? champA : champB;
    return {
      category: 'MATCHUP',
      advantagedChampId: buster.id,
      intensity: 3,
      description: `Desgaste contra resistencias altas: El daño verdadero o porcentual de ${buster.name} mitiga la ventaja de vida y armadura de ${tank.name}. El tanque puede responder forzando peleas grupales tempranas con su control de masas antes de que el duelista complete sus objetos.`
    };
  }

  return null;
}
