import { getAbilityModels, factsOf } from './abilityModels';
import type { AbilityModel, CausalInteraction, InteractionScan, InteractionTier, ModelFact } from './types';

const TIER_WEIGHT: Record<InteractionTier, number> = { 1: 1, 2: 0.6, 3: 0.25, 4: 0.05, 5: 0 };
const nm = (m: AbilityModel) => `${m.name} (${m.key})`;

type Draft = Omit<CausalInteraction, 'id' | 'relation' | 'championA' | 'abilityA' | 'championB' | 'abilityB' | 'weight' | 'layer' | 'sources' | 'limitations'>;

function mk(rel: 'ALLY' | 'ENEMY', a: AbilityModel, b: AbilityModel, p: Draft, relied: ModelFact[] = []): CausalInteraction {
  // Deduplicar los hechos en los que realmente se apoya la regla
  const dedupFacts = (arr: ModelFact[]) =>
    arr.filter((f, i, list) => list.findIndex(x => x.prop === f.prop && x.value === f.value && x.ref === f.ref && x.source === f.source && x.condition === f.condition) === i);
  const reliedFacts = dedupFacts(relied);
  // Una conclusión no puede ser más fuerte que su evidencia más débil:
  // texto léxico de baja confianza o discrepancia pendiente de verificación → situacional como máximo.
  const weak = reliedFacts.filter(f => f.confidence === 'BAJA' && f.condition !== 'PENDIENTE_VERIFICACION_DDRAGON');
  const pendingDiscrepancy = reliedFacts.filter(f => f.validation === 'NO_VERIFICADO' && f.source !== 'ENRIQUECIMIENTO_MANUAL');
  const manualUnverified = reliedFacts.filter(f => f.validation === 'NO_VERIFICADO' && f.source === 'ENRIQUECIMIENTO_MANUAL');

  let tier = p.tier;
  const limitations: string[] = [];
  if (weak.length && tier < 3) { tier = 3; }
  if (pendingDiscrepancy.length && tier < 3) { tier = 3; }
  for (const f of weak) limitations.push(`${f.prop} proviene de un patrón léxico de la descripción (confianza baja)`);
  for (const f of pendingDiscrepancy) limitations.push(`${f.prop}=${f.value} está pendiente de verificación cruzada contra Data Dragon (NO_VERIFICADO)`);
  for (const f of manualUnverified) limitations.push(`${f.prop} es anotación manual sin verificación cruzada (NO_VERIFICADO)`);
  if (tier === 4) limitations.push('Evidencia incompleta: no demuestra la interacción ni la descarta');
  if (tier === 3) limitations.push('Depende del contexto de la partida');

  const ease = 1 / Math.sqrt(p.difficulty);
  const weight = +(TIER_WEIGHT[tier] * (p.importance / 3) * ease).toFixed(3);
  const hasAnyUnverified = reliedFacts.some(f => f.validation === 'NO_VERIFICADO') || reliedFacts.some(f => f.confidence === 'BAJA');
  const hasCrossConfirmed = reliedFacts.some(f => f.validation === 'CONFIRMADO_POR_DOS_FUENTES');
  const layer = !hasAnyUnverified && hasCrossConfirmed ? 'MECANICA_CONFIRMADA' : 'INFERENCIA_MECANICA';
  const sources = reliedFacts.slice(0, 8);
  return { id: `${rel}:${a.championId}${a.key}>${b.championId}${b.key}:${p.kind}`, relation: rel, championA: a.championId, abilityA: nm(a), championB: b.championId, abilityB: nm(b), weight, layer, ...p, tier, sources, limitations };
}

const hasCondition = (f: ModelFact) => Boolean(f.condition && f.condition !== 'PENDIENTE_VERIFICACION_DDRAGON');

/** Reglas genéricas sobre primitivas. A es la habilidad "causa" y B la que recibe/aporta el contexto. */
function allyRules(a: AbilityModel, b: AbilityModel, out: CausalInteraction[], rej: CausalInteraction[]) {
  // R1: desplazamiento + borde/perímetro que controla al cruzar
  if (a.displacement && b.zone?.crossingStun) {
    const d = a.displacement;
    const ring = nm(b);
    const reliedR1 = [
      ...factsOf(a, ['DISPLACE_DIRECTION', 'DISPLACEMENT', 'STATUS']).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || f.value === 'DISPLACEMENT')),
      ...factsOf(b, ['ZONE', 'STATUS']).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || b.hardCc.includes(f.value))),
    ];
    const common = {
      kind: 'DESPLAZAMIENTO_A_BORDE',
      headline: `${nm(a)} puede empujar a un enemigo a través del borde de ${ring}, que aturde al cruzarlo`,
      window: `El borde existe tras ${b.zone.delayedSeconds ?? '?'}s de retraso y dura ~${b.zone.durationSeconds ?? '?'}s`,
      importance: 2 as const,
      responses: ['El rival puede evitar el borde si no está alineado con la trayectoria', 'Una inmunidad a control (escudo de hechizos, inmunidad) anula el aturdimiento'],
    };
    if (d.direction === 'UNKNOWN') {
      out.push(mk('ALLY', a, b, { ...common, headline: `Hipótesis: ${nm(a)} podría empujar a un enemigo a través del borde de ${ring}, pero faltan datos de dirección`, tier: 4, difficulty: 3,
        chain: [`${nm(a)} desplaza, pero los datos no indican dirección ni trayectoria`, `${ring} aturde al cruzar el borde`],
        preconditions: ['Falta confirmar la dirección y distancia del desplazamiento'],
        executability: { success: 'Sin datos', trajectory: 'Dirección desconocida', collision: 'Depende del cruce del borde', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Sin datos' } }, reliedR1));
    } else if (d.direction === 'SOURCE_CHOSEN' || d.interruptible) {
      out.push(mk('ALLY', a, b, { ...common, tier: 3, difficulty: 3,
        chain: [`${nm(a)} lanza al objetivo en la dirección que elige su dueño`, `Si cruza el borde de ${ring}, recibe el aturdimiento`],
        preconditions: ['Completar el lanzamiento sin ser interrumpido', 'Que el borde esté activo y alineado con la dirección elegida'],
        executability: { success: 'No garantizado: depende del cast completo', trajectory: 'Elegida por el lanzador, requiere alineación con el borde', collision: 'Aturde solo si el cruce ocurre', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Evitable interrumpiendo o esquivando el cast' } }, reliedR1));
    } else {
      const dirTxt = d.direction === 'AWAY_FROM_SOURCE' ? 'alejándolo de quien lo lanza' : 'acercándolo a quien lo lanza';
      const unknownDist = d.distance === 'UNKNOWN';
      out.push(mk('ALLY', a, b, { ...common, tier: unknownDist ? 3 : 2, difficulty: 2,
        chain: [`${nm(a)} desplaza al objetivo ${dirTxt}`, `Si la línea de desplazamiento atraviesa el borde de ${ring}, el objetivo es aturdido`],
        preconditions: [`El objetivo debe estar dentro o junto al perímetro con el borde en la línea de desplazamiento`, 'El borde ya debe estar formado', ...(unknownDist ? ['La distancia del desplazamiento no está en los datos: no se puede demostrar que alcance el borde'] : [])],
        executability: { success: d.sourceDashesToTarget ? 'Requiere llegar al objetivo (dash propio)' : 'Requiere impactar al objetivo', trajectory: `Dirección ${d.direction === 'AWAY_FROM_SOURCE' ? 'opuesta al lanzador' : 'hacia el lanzador'}: define de qué lado debe estar el borde`, collision: 'Aturde al cruzar el borde, no por chocar con él', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'El rival puede evitarlo saliendo de la línea o saltando antes de formarse el borde' } }, reliedR1));
    }
  }
  // R2: desplazamiento con estampa + terreno creado por aliado
  if (a.displacement?.wallStun && b.zone?.actsAsTerrain) {
    const reliedR2 = [
      ...factsOf(a, ['DISPLACEMENT', 'DISPLACE_DIRECTION', 'COLLISION_STUN', 'STATUS']).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || f.value === 'DISPLACEMENT' || a.hardCc.includes(f.value))),
      ...factsOf(b, ['ZONE']),
    ];
    out.push(mk('ALLY', a, b, { tier: 2, kind: 'ESTAMPA_EN_TERRENO', difficulty: 2, importance: 2,
      headline: `${nm(a)} puede estampar a un enemigo contra ${nm(b)}`,
      chain: [`${nm(b)} crea un obstáculo que cuenta como terreno`, `${nm(a)} empuja al objetivo contra él y lo aturde`],
      preconditions: ['El obstáculo debe estar en la línea de desplazamiento detrás del objetivo', 'Debe seguir activo'],
      responses: ['El rival puede evitar quedar entre la fuente y el obstáculo'],
      executability: { success: 'Requiere alcanzar al objetivo', trajectory: a.displacement.direction === 'SOURCE_CHOSEN' ? 'Elegida por el lanzador' : 'Opuesta al lanzador', collision: 'Aturde al chocar con terreno', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Parcialmente evitable' } }, reliedR2));
  }
  // R3: reacciones a estados (p.ej. AIRBORNE) habilitadas por un aliado
  if (a.requiresTargetState?.includes('AIRBORNE') && b.appliesKnockup) {
    const direct = b.reliable || b.aoe;
    const reliedR3 = [
      ...factsOf(a, ['REQUIRES_TARGET_STATE']),
      ...factsOf(b, ['STATUS']).filter(f => !hasCondition(f) && f.value === 'KNOCKUP'),
    ];
    out.push(mk('ALLY', a, b, { tier: direct ? 1 : 2, kind: 'HABILITACION_AEREA', difficulty: direct ? 1 : 2, importance: 3,
      headline: `${nm(b)} deja al objetivo en el aire, que es la condición que ${nm(a)} necesita`,
      chain: [`${nm(b)} aplica derribo/elevación`, `Con el objetivo en el aire, ${nm(a)} cumple su requisito de activación`],
      preconditions: direct ? ['Impactar el derribo'] : ['Impactar el derribo, que no es fiable por sí solo'],
      window: 'Mientras dure el estado aéreo',
      responses: ['Inmunidad o cleanse antes de que impacte', 'Un objetivo ya inmune a derribo no cumple la condición'],
      executability: { success: direct ? 'Directo si el derribo conecta' : 'Condicional', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable por inmunidad a CC', avoidability: b.aoe ? 'Difícil de evitar (área)' : 'Evitable' } }, reliedR3));
  }
  // R4: zona sin control duro junto a perímetro: contexto, no sinergia de CC
  if (a.zone && !a.zone.crossingStun && (a.zone.slows || a.zone.damages) && b.zone?.crossingStun) {
    const reliedR4 = [
      ...factsOf(a, ['ZONE', 'STATUS']).filter(f => f.prop !== 'STATUS' || f.value === 'SLOW'),
      ...factsOf(b, ['ZONE', 'STATUS']).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || b.hardCc.includes(f.value))),
    ];
    out.push(mk('ALLY', a, b, { tier: 3, kind: 'ZONA_Y_PERIMETRO', difficulty: 2, importance: 1,
      headline: `${nm(a)} castiga a quien se queda en el área; ${nm(b)} aturda solo al cruzar su borde`,
      chain: [`${nm(a)} ralentiza/daña en su zona (no aplica aturdimiento)`, `${nm(b)} aturda únicamente al cruzar el borde`],
      preconditions: ['Superposición espacial de ambas zonas', 'La ralentización dificulta salir del perímetro, no lo convierte en aturdimiento'],
      responses: ['El rival puede salir de la zona antes de que el perímetro se forme'],
      executability: { success: 'Ninguno de los dos efectos depende del otro', trajectory: 'No aplica', collision: 'No aplica', immunity: 'La ralentización no es bloqueada por inmunidad a CC duro', avoidability: 'Evitable' } }, reliedR4));
    rej.push(mk('ALLY', a, b, { tier: 5, kind: 'ZONA_NO_ATURDE', difficulty: 1, importance: 1,
      headline: `${nm(a)} no aplica aturdimiento ni convierte la ralentización en control`,
      chain: [], preconditions: [], responses: [] }, reliedR4));
  }
  // R6: retraso de muerte condicionado a baja + habilidad que asegura/encadena bajas.
  // El aliado con muerte retrasada puede usar la ventana para conseguir la baja que lo salva; si su habilidad reinicia con la
  // baja, la ventana permite encadenar más. Es condicional: depende de que la baja sea alcanzable dentro de la ventana.
  if (a.delaysDeath?.savesOnTakedown && b.takedownReset && a.championId !== b.championId) {
    const reliedR6 = [...factsOf(a, ['DELAYSDEATH']), ...factsOf(b, ['TAKEDOWNRESET'])];
    out.push(mk('ALLY', a, b, { tier: 3, kind: 'SALVACION_POR_BAJA', difficulty: 2, importance: 3,
      headline: `${nm(a)} retrasa la muerte de ${b.championId}; si ${nm(b)} consigue una baja en la ventana, sobrevive y puede encadenar otra`,
      chain: [`${nm(a)} retrasa la muerte del aliado durante la ventana`, `${nm(b)} puede asegurar una baja (reinicia su enfriamiento)`, 'La baja salva al aliado y habilita seguir peleando'],
      preconditions: [`${b.championId} debe tener objetivos al alcance durante la ventana`, 'Requiere ejecutar la baja antes de que la ventana termine'],
      responses: ['Enfocar a otro objetivo y dejar morir tras la ventana', 'Control o corte de daño sobre el aliado antes de que consiga la baja', 'Mantener objetivos fuera de alcance'],
      executability: { success: 'Depende de que la baja sea alcanzable en la ventana', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable', avoidability: 'Evitable' } }, reliedR6));
  }
  // R5: cadena de controles duros: situacional, nunca sinergia automática
  if (a.hardCc.length && b.hardCc.length && a.key !== 'P' && b.key !== 'P' && !a.zone?.crossingStun && !b.zone?.crossingStun) {
    const reliedR5 = [
      ...factsOf(a, ['STATUS']).filter(f => !hasCondition(f) && a.hardCc.includes(f.value)),
      ...factsOf(b, ['STATUS']).filter(f => !hasCondition(f) && b.hardCc.includes(f.value)),
    ];
    out.push(mk('ALLY', a, b, { tier: 3, kind: 'CADENA_DE_CONTROL', difficulty: 2, importance: 2,
      headline: `${nm(a)} y ${nm(b)} pueden encadenar control si ambos conectan`,
      chain: [`${nm(a)} aplica ${a.hardCc.join('/')}`, `${nm(b)} aplica ${b.hardCc.join('/')}`],
      preconditions: ['Ambos deben conectar en la misma ventana', 'Los controles de un mismo tipo pueden no acumularse'],
      responses: ['Cleanse / inmunidad / evitar el primer control'],
      executability: { success: 'Cada control depende de su propio impacto', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable', avoidability: 'Evitable' } }, reliedR5));
  }
}

function enemyRules(a: AbilityModel, b: AbilityModel, out: CausalInteraction[], rej: CausalInteraction[]) {
  // a pertenece a quien responde; b es la habilidad rival
  // E1: zona que intercepta desplazamientos propios (dash) del rival — excluye habilidades propias con ccGuard UNSTOPPABLE/IMMUNE
  if (a.zone?.interceptsDashes && b.selfDash && b.ccGuard?.mode !== 'UNSTOPPABLE' && b.ccGuard?.mode !== 'IMMUNE') {
    const effects = a.zone.onIntercept ?? [];
    const effTxt = effects.length ? `; según los datos oficiales, el intento interceptado produce: ${effects.map(e => e.replace('STATUS:', '').replace('DAMAGE:', 'daño ').toLowerCase()).join(', ')}` : '; los datos no especifican efectos adicionales';
    const reliedE1 = [
      ...factsOf(a, ['INTERCEPTS_DASHES', 'STATUS', 'DAMAGE']),
      ...factsOf(b, ['DASHES_SELF', 'SELFDASH']),
    ];
    out.push(mk('ENEMY', a, b, { tier: 2, kind: 'INTERCEPTACION_DE_DESPLAZAMIENTO', difficulty: 1, importance: 2,
      headline: `${nm(a)} puede interceptar ${nm(b)} si el desplazamiento ocurre dentro de su zona${effTxt}`,
      chain: [`${nm(b)} mueve a su dueño (dash)`, `${nm(a)} proyecta una zona que detiene dashes enemigos`, 'El desplazamiento se interrumpe', ...effects.map(e => `Efecto atribuido al intento interceptado: ${e}`)],
      preconditions: ['El dash debe iniciarse o atravesar la zona mientras está activa', `${nm(a)} debe estar disponible`, 'Los efectos solo aplican si el dash es realmente detenido'],
      window: `Mientras la zona de ${nm(a)} esté activa`,
      responses: ['Iniciar el dash desde fuera de la zona o esperar a que expire', 'Forzar a gastar la habilidad antes', 'Usar movilidad no catalogada como dash si existe'],
      executability: { success: 'Condicionado a posición y a que el dash entre en la zona', trajectory: 'El dash debe atravesar la zona', collision: 'No aplica', immunity: 'Esta habilidad no posee protección imparable durante el dash', avoidability: 'Evitable respetando el área' } }, reliedE1));
  }
  // E2: perímetro que aturde al cruzar contra dash que cruza el borde — excluye dashes propios imparables/inmunes
  if (a.zone?.crossingStun && b.selfDash && b.ccGuard?.mode !== 'UNSTOPPABLE' && b.ccGuard?.mode !== 'IMMUNE') {
    const reliedE2 = [
      ...factsOf(a, ['ZONE', 'STATUS']).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || a.hardCc.includes(f.value))),
      ...factsOf(b, ['DASHES_SELF', 'SELFDASH']),
    ];
    out.push(mk('ENEMY', a, b, { tier: 3, kind: 'CASTIGO_DE_CRUCE', difficulty: 2, importance: 1,
      headline: `${nm(a)} puede castigar un ${nm(b)} cuyo dash cruce el borde`,
      chain: [`${nm(b)} mueve a su dueño`, `Si cruza el borde de ${nm(a)} queda aturdido`],
      preconditions: ['El perímetro debe estar formado y el dash debe cruzarlo'],
      responses: ['No dashear a través del borde; esperar a que expire'],
      executability: { success: 'Depende de la trayectoria del dash', trajectory: 'Cruce del borde', collision: 'Aturde al cruzar', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Evitable' } }, reliedE2));
  }
  // E3: guardia de CC contra habilidades de control
  if (a.ccGuard && b.hardCc.length) {
    const g = a.ccGuard;
    const reliedE3 = [
      ...factsOf(a, ['CCGUARD', 'SPELL_SHIELD', 'UNSTOPPABLE']),
      ...factsOf(b, ['STATUS']).filter(f => !hasCondition(f) && b.hardCc.includes(f.value)),
    ];
    if (g.mode === 'PARRY') {
      out.push(mk('ENEMY', a, b, { tier: 3, kind: 'PARADA_DE_CONTROL', difficulty: 3, importance: 2,
        headline: `${nm(a)} puede bloquear ${nm(b)}${g.returnsStunToSource ? ' y devolver aturdimiento' : ''} si acierta la ventana`,
        chain: [`${nm(a)} abre una ventana de ${g.windowSeconds ?? '?'}s`, `Si ${nm(b)} golpea dentro de la ventana, el control se bloquea`, ...(g.returnsStunToSource ? ['La fuente recibe el aturdimiento de vuelta'] : [])],
        preconditions: ['Anticipar el momento del impacto', 'Estar al alcance del lanzamiento'],
        window: `${g.windowSeconds ?? '?'}s`,
        responses: ['Retrasar el control hasta que termine la ventana', 'Usar un control que no sea de impacto único'],
        executability: { success: 'Exige timing preciso', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Funciona como inmunidad temporal', avoidability: 'Contrajuego por timing' } }, reliedE3));
    }
    // Imparable/inmunidad temporal: es una propiedad de la habilidad, no una interacción estratégica; no invalida rotaciones completas.
  }
  // E5: interrupción dedicada de canalizaciones sin necesidad de silencio ni aturdimiento
  if (a.interruptsChannel && b.channeled?.canBeInterrupted && b.ccGuard?.mode !== 'UNSTOPPABLE' && b.ccGuard?.mode !== 'IMMUNE') {
    const reliedE5 = [
      ...factsOf(a, ['INTERRUPTS_CHANNEL', 'INTERRUPTS_TARGET']),
      ...factsOf(b, ['CHANNELED', 'CHANNELED_SPELL']),
    ];
    out.push(mk('ENEMY', a, b, { tier: 2, kind: 'INTERRUPCION_DE_CANALIZACION', difficulty: 1, importance: 3,
      headline: `${nm(a)} interrumpe directamente la canalización de ${nm(b)} sin depender de silencio`,
      chain: [`${nm(b)} inicia su canalización`, `${nm(a)} aplica corte de canalización al impactar`, `Se cancela ${nm(b)}`],
      preconditions: [`${nm(a)} debe estar disponible durante el inicio de la canalización`],
      window: 'Durante el tiempo de canalización',
      responses: ['Esperar a que se gaste la herramienta de interrupción o cubrirse con escudo de hechizos'],
      executability: { success: 'Directo al impactar durante la canalización', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable por escudo de hechizos o inmunidad', avoidability: 'Contrajuego por secuencia de enfriamientos' } }, reliedE5));
  }
  // E4: se descarta (tier 5) que una zona sin control "aturda" a un objetivo
  if (a.zone && !a.zone.crossingStun && !a.hardCc.length && (a.zone.slows || a.zone.damages) && b.requiresTargetState?.includes('AIRBORNE')) {
    const reliedE4 = [
      ...factsOf(a, ['ZONE', 'STATUS']),
      ...factsOf(b, ['REQUIRES_TARGET_STATE']),
    ];
    rej.push(mk('ENEMY', a, b, { tier: 5, kind: 'ZONA_NO_HABILITA', difficulty: 1, importance: 1,
      headline: `${nm(a)} no deja al objetivo en el aire: no habilita ${nm(b)}`, chain: [], preconditions: [], responses: [] }, reliedE4));
  }
}

const cache = new Map<string, CausalInteraction[][]>();

export function evaluateAbilityModelPair(
  ma: AbilityModel[],
  mb: AbilityModel[],
  relation: 'ALLY' | 'ENEMY'
): { relevant: CausalInteraction[]; rejected: CausalInteraction[] } {
  const out: CausalInteraction[] = [], rej: CausalInteraction[] = [];
  for (const a of ma) for (const b of mb) {
    if (relation === 'ALLY') { allyRules(a, b, out, rej); allyRules(b, a, out, rej); }
    else { enemyRules(a, b, out, rej); }
  }
  const seen = new Set<string>();
  const dedup = (arr: CausalInteraction[]) => arr.filter(i => {
    const k = i.kind === 'CADENA_DE_CONTROL' ? [i.championA + i.abilityA, i.championB + i.abilityB].sort().join('~') + i.kind : i.id;
    if (seen.has(k)) return false; seen.add(k); return true;
  });
  let rel = dedup(out);
  const chains = rel.filter(i => i.kind === 'CADENA_DE_CONTROL');
  const strong = rel.some(i => i.kind !== 'CADENA_DE_CONTROL' && i.tier <= 2);
  rel = rel.filter(i => i.kind !== 'CADENA_DE_CONTROL');
  if (!strong && chains.length) rel.push(chains.sort((x, y) => y.weight - x.weight || x.id.localeCompare(y.id))[0]);
  return { relevant: rel, rejected: dedup(rej) };
}

export function evaluatePair(champA: string, champB: string, relation: 'ALLY' | 'ENEMY'): { relevant: CausalInteraction[]; rejected: CausalInteraction[] } {
  const ck = `${relation}:${champA}|${champB}`;
  let hit = cache.get(ck);
  if (!hit) {
    const ma = getAbilityModels(champA), mb = getAbilityModels(champB);
    const res = evaluateAbilityModelPair(ma, mb, relation);
    hit = [res.relevant, res.rejected];
    cache.set(ck, hit);
  }
  return { relevant: hit[0], rejected: hit[1] };
}

/** Escanea el tablero completo. Importancia agregada = mejor + 30% de la segunda (no escala con la cantidad). */
export function scanBoardInteractions(allies: string[], enemies: string[], opts: { max?: number } = {}): InteractionScan {
  const sortedAllies = [...allies].sort((a, b) => a.localeCompare(b));
  const sortedEnemies = [...enemies].sort((a, b) => a.localeCompare(b));
  const all: CausalInteraction[] = [], rejected: CausalInteraction[] = [];
  for (let i = 0; i < sortedAllies.length; i++) for (let j = i + 1; j < sortedAllies.length; j++) {
    const r = evaluatePair(sortedAllies[i], sortedAllies[j], 'ALLY'); all.push(...r.relevant); rejected.push(...r.rejected);
  }
  for (const x of sortedAllies) for (const y of sortedEnemies) {
    const r = evaluatePair(x, y, 'ENEMY'); all.push(...r.relevant); rejected.push(...r.rejected);
    const r2 = evaluatePair(y, x, 'ENEMY'); all.push(...r2.relevant.map(i => ({ ...i }))); rejected.push(...r2.rejected);
  }
  const totals: Record<InteractionTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: rejected.length };
  for (const i of all) totals[i.tier]++;
  const ranked = [...all].sort((a, b) => b.weight - a.weight || a.tier - b.tier || a.id.localeCompare(b.id));
  // Una interacción por (par, tipo); para respuestas al rival, una por campeón que responde y tipo (una parada no neutraliza varias habilidades)
  const seenKinds = new Set<string>();
  const unique = ranked.filter(i => { const k = i.relation === 'ENEMY' ? `ENEMY:${i.championA}:${i.kind}` : `ALLY:${i.championA}:${i.championB}:${i.kind}`; if (seenKinds.has(k)) return false; seenKinds.add(k); return true; });
  const strategicImportance = +((unique[0]?.weight ?? 0) + 0.3 * (unique[1]?.weight ?? 0)).toFixed(3);
  return { relevant: unique.slice(0, opts.max ?? 6), rejected, strategicImportance, totals };
}
