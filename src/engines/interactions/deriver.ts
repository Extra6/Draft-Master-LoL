import { getAbilityModels } from './abilityModels';
import type { AbilityModel, CausalInteraction, InteractionScan, InteractionTier } from './types';

const TIER_WEIGHT: Record<InteractionTier, number> = { 1: 1, 2: 0.6, 3: 0.25, 4: 0.05, 5: 0 };
const nm = (m: AbilityModel) => `${m.name} (${m.key})`;

function mk(
  rel: 'ALLY' | 'ENEMY',
  a: AbilityModel,
  b: AbilityModel,
  p: Omit<CausalInteraction, 'id' | 'relation' | 'championA' | 'abilityA' | 'championB' | 'abilityB' | 'weight' | 'layer'>,
): CausalInteraction {
  const ease = 1 / Math.sqrt(p.difficulty);
  const weight = +(TIER_WEIGHT[p.tier] * (p.importance / 3) * ease).toFixed(3);
  const layer = a.layer === 'MECANICA_CONFIRMADA' && b.layer === 'MECANICA_CONFIRMADA' ? 'MECANICA_CONFIRMADA' : 'INFERENCIA_MECANICA';
  return { id: `${rel}:${a.championId}${a.key}>${b.championId}${b.key}:${p.kind}`, relation: rel, championA: a.championId, abilityA: nm(a), championB: b.championId, abilityB: nm(b), weight, layer, ...p };
}

/** Reglas genéricas sobre primitivas. A es la habilidad "causa" y B la que recibe/aporta el contexto. */
function allyRules(a: AbilityModel, b: AbilityModel, out: CausalInteraction[], rej: CausalInteraction[]) {
  // R1: desplazamiento + borde/perímetro que controla al cruzar
  if (a.displacement && b.zone?.crossingStun) {
    const d = a.displacement;
    const ring = nm(b);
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
        executability: { success: 'Sin datos', trajectory: 'Dirección desconocida', collision: 'Depende del cruce del borde', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Sin datos' } }));
    } else if (d.direction === 'SOURCE_CHOSEN' || d.interruptible) {
      out.push(mk('ALLY', a, b, { ...common, tier: 3, difficulty: 3,
        chain: [`${nm(a)} lanza al objetivo en la dirección que elige su dueño`, `Si cruza el borde de ${ring}, recibe el aturdimiento`],
        preconditions: ['Completar el lanzamiento sin ser interrumpido', 'Que el borde esté activo y alineado con la dirección elegida'],
        executability: { success: 'No garantizado: depende del cast completo', trajectory: 'Elegida por el lanzador, requiere alineación con el borde', collision: 'Aturde solo si el cruce ocurre', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Evitable interrumpiendo o esquivando el cast' } }));
    } else {
      const dirTxt = d.direction === 'AWAY_FROM_SOURCE' ? 'alejándolo de quien lo lanza' : 'acercándolo a quien lo lanza';
      out.push(mk('ALLY', a, b, { ...common, tier: 2, difficulty: 2,
        chain: [`${nm(a)} desplaza al objetivo ${dirTxt}`, `Si la línea de desplazamiento atraviesa el borde de ${ring}, el objetivo es aturdido`],
        preconditions: [`El objetivo debe estar dentro o junto al perímetro con el borde en la línea de desplazamiento`, 'El borde ya debe estar formado'],
        executability: { success: d.sourceDashesToTarget ? 'Requiere llegar al objetivo (dash propio)' : 'Requiere impactar al objetivo', trajectory: `Dirección ${d.direction === 'AWAY_FROM_SOURCE' ? 'opuesta al lanzador' : 'hacia el lanzador'}: define de qué lado debe estar el borde`, collision: 'Aturde al cruzar el borde, no por chocar con él', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'El rival puede evitarlo saliendo de la línea o saltando antes de formarse el borde' } }));
    }
  }
  // R2: desplazamiento con estampa + terreno creado por aliado
  if (a.displacement?.wallStun && b.zone?.actsAsTerrain) {
    out.push(mk('ALLY', a, b, { tier: 2, kind: 'ESTAMPA_EN_TERRENO', difficulty: 2, importance: 2,
      headline: `${nm(a)} puede estampar a un enemigo contra ${nm(b)}`,
      chain: [`${nm(b)} crea un obstáculo que cuenta como terreno`, `${nm(a)} empuja al objetivo contra él y lo aturde`],
      preconditions: ['El obstáculo debe estar en la línea de desplazamiento detrás del objetivo', 'Debe seguir activo'],
      responses: ['El rival puede evitar quedar entre la fuente y el obstáculo'],
      executability: { success: 'Requiere alcanzar al objetivo', trajectory: a.displacement.direction === 'SOURCE_CHOSEN' ? 'Elegida por el lanzador' : 'Opuesta al lanzador', collision: 'Aturde al chocar con terreno', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Parcialmente evitable' } }));
  }
  // R3: reacciones a estados (p.ej. AIRBORNE) habilitadas por un aliado
  if (a.requiresTargetState?.includes('AIRBORNE') && b.appliesKnockup) {
    const direct = b.reliable || b.aoe;
    out.push(mk('ALLY', a, b, { tier: direct ? 1 : 2, kind: 'HABILITACION_AEREA', difficulty: direct ? 1 : 2, importance: 3,
      headline: `${nm(b)} deja al objetivo en el aire, que es la condición que ${nm(a)} necesita`,
      chain: [`${nm(b)} aplica derribo/elevación`, `Con el objetivo en el aire, ${nm(a)} cumple su requisito de activación`],
      preconditions: direct ? ['Impactar el derribo'] : ['Impactar el derribo, que no es fiable por sí solo'],
      window: 'Mientras dure el estado aéreo',
      responses: ['Inmunidad o cleanse antes de que impacte', 'Un objetivo ya inmune a derribo no cumple la condición'],
      executability: { success: direct ? 'Directo si el derribo conecta' : 'Condicional', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable por inmunidad a CC', avoidability: b.aoe ? 'Difícil de evitar (área)' : 'Evitable' } }));
  }
  // R4: zona sin control duro junto a perímetro: contexto, no sinergia de CC
  if (a.zone && !a.zone.crossingStun && (a.zone.slows || a.zone.damages) && b.zone?.crossingStun) {
    out.push(mk('ALLY', a, b, { tier: 3, kind: 'ZONA_Y_PERIMETRO', difficulty: 2, importance: 1,
      headline: `${nm(a)} castiga a quien se queda en el área; ${nm(b)} aturda solo al cruzar su borde`,
      chain: [`${nm(a)} ralentiza/daña en su zona (no aplica aturdimiento)`, `${nm(b)} aturda únicamente al cruzar el borde`],
      preconditions: ['Superposición espacial de ambas zonas', 'La ralentización dificulta salir del perímetro, no lo convierte en aturdimiento'],
      responses: ['El rival puede salir de la zona antes de que el perímetro se forme'],
      executability: { success: 'Ninguno de los dos efectos depende del otro', trajectory: 'No aplica', collision: 'No aplica', immunity: 'La ralentización no es bloqueada por inmunidad a CC duro', avoidability: 'Evitable' } }));
    rej.push(mk('ALLY', a, b, { tier: 5, kind: 'ZONA_NO_ATURDE', difficulty: 1, importance: 1,
      headline: `${nm(a)} no aplica aturdimiento ni convierte la ralentización en control`,
      chain: [], preconditions: [], responses: [] }));
  }
  // R5: cadena de controles duros: situacional, nunca sinergia automática
  if (a.hardCc.length && b.hardCc.length && a.key !== 'P' && b.key !== 'P' && !a.zone?.crossingStun && !b.zone?.crossingStun) {
    out.push(mk('ALLY', a, b, { tier: 3, kind: 'CADENA_DE_CONTROL', difficulty: 2, importance: 2,
      headline: `${nm(a)} y ${nm(b)} pueden encadenar control si ambos conectan`,
      chain: [`${nm(a)} aplica ${a.hardCc.join('/')}`, `${nm(b)} aplica ${b.hardCc.join('/')}`],
      preconditions: ['Ambos deben conectar en la misma ventana', 'Los controles de un mismo tipo pueden no acumularse'],
      responses: ['Cleanse / inmunidad / evitar el primer control'],
      executability: { success: 'Cada control depende de su propio impacto', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable', avoidability: 'Evitable' } }));
  }
}

function enemyRules(a: AbilityModel, b: AbilityModel, out: CausalInteraction[], rej: CausalInteraction[]) {
  // a pertenece a quien responde; b es la habilidad rival
  // E1: zona que intercepta dashes contra habilidades con dash propio
  if (a.zone?.interruptsEnemyDashes && b.selfDash) {
    out.push(mk('ENEMY', a, b, { tier: 2, kind: 'INTERRUPCION_DE_DASH', difficulty: 1, importance: 2,
      headline: `${nm(a)} interrumpe ${nm(b)} si el dash ocurre dentro de su área`,
      chain: [`${nm(b)} requiere desplazar a su dueño`, `${nm(a)} intercepta dashes dentro del área`, 'El dash se interrumpe (no se atribuye aturdimiento)'],
      preconditions: ['El dash debe iniciarse dentro del área activa', `${nm(a)} debe estar disponible`],
      window: `Mientras ${nm(a)} esté activo`,
      responses: ['Iniciar el dash desde fuera del área', 'Forzar a gastar la habilidad antes'],
      executability: { success: 'Condicionado a posición', trajectory: 'No aplica', collision: 'No aplica', immunity: 'No depende de inmunidad a CC', avoidability: 'Evitable respetando el área' } }));
  }
  // E2: perímetro que aturde al cruzar contra dash que cruza el borde
  if (a.zone?.crossingStun && b.selfDash) {
    out.push(mk('ENEMY', a, b, { tier: 3, kind: 'CASTIGO_DE_CRUCE', difficulty: 2, importance: 1,
      headline: `${nm(a)} puede castigar un ${nm(b)} cuyo dash cruce el borde`,
      chain: [`${nm(b)} mueve a su dueño`, `Si cruza el borde de ${nm(a)} queda aturdido`],
      preconditions: ['El perímetro debe estar formado y el dash debe cruzarlo'],
      responses: ['No dashear a través del borde; esperar a que expire'],
      executability: { success: 'Depende de la trayectoria del dash', trajectory: 'Cruce del borde', collision: 'Aturde al cruzar', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Evitable' } }));
  }
  // E3: guardia de CC contra habilidades de control
  if (a.ccGuard && b.hardCc.length) {
    const g = a.ccGuard;
    if (g.mode === 'PARRY') {
      out.push(mk('ENEMY', a, b, { tier: 3, kind: 'PARADA_DE_CONTROL', difficulty: 3, importance: 2,
        headline: `${nm(a)} puede bloquear ${nm(b)}${g.returnsStunToSource ? ' y devolver aturdimiento' : ''} si acierta la ventana`,
        chain: [`${nm(a)} abre una ventana de ${g.windowSeconds ?? '?'}s`, `Si ${nm(b)} golpea dentro de la ventana, el control se bloquea`, ...(g.returnsStunToSource ? ['La fuente recibe el aturdimiento de vuelta'] : [])],
        preconditions: ['Anticipar el momento del impacto', 'Estar al alcance del lanzamiento'],
        window: `${g.windowSeconds ?? '?'}s`,
        responses: ['Retrasar el control hasta que termine la ventana', 'Usar un control que no sea de impacto único'],
        executability: { success: 'Exige timing preciso', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Funciona como inmunidad temporal', avoidability: 'Contrajuego por timing' } }));
    } else if (g.mode === 'UNSTOPPABLE') {
      out.push(mk('ENEMY', a, b, { tier: 2, kind: 'IMPARABLE', difficulty: 1, importance: 2,
        headline: `${nm(b)} no interrumpe ${nm(a)} mientras está activo (imparable)`,
        chain: [`${nm(a)} ignora control durante su ejecución`], preconditions: ['Solo durante la ejecución'],
        responses: ['Controlar antes de que empiece o después de que termine'], window: 'Durante la ejecución',
        executability: { success: 'Directo', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Es la inmunidad', avoidability: 'Contrajuego previo/posterior' } }));
    }
  }
  // E4: se descarta (tier 5) que una zona sin control "aturda" a un objetivo
  if (a.zone && !a.zone.crossingStun && !a.hardCc.length && (a.zone.slows || a.zone.damages) && b.requiresTargetState?.includes('AIRBORNE')) {
    rej.push(mk('ENEMY', a, b, { tier: 5, kind: 'ZONA_NO_HABILITA', difficulty: 1, importance: 1,
      headline: `${nm(a)} no deja al objetivo en el aire: no habilita ${nm(b)}`, chain: [], preconditions: [], responses: [] }));
  }
}

const cache = new Map<string, CausalInteraction[][]>();

export function evaluatePair(champA: string, champB: string, relation: 'ALLY' | 'ENEMY'): { relevant: CausalInteraction[]; rejected: CausalInteraction[] } {
  const ck = `${relation}:${champA}|${champB}`;
  let hit = cache.get(ck);
  if (!hit) {
    const out: CausalInteraction[] = [], rej: CausalInteraction[] = [];
    const ma = getAbilityModels(champA), mb = getAbilityModels(champB);
    for (const a of ma) for (const b of mb) {
      if (relation === 'ALLY') { allyRules(a, b, out, rej); allyRules(b, a, out, rej); }
      else { enemyRules(a, b, out, rej); }
    }
    // Ally rules se evalúan en ambos sentidos; para ENEMY solo (A responde a B) y B responde a A en la llamada simétrica
    // Quitar duplicados de CADENA_DE_CONTROL (simétrica)
    const seen = new Set<string>();
    const dedup = (arr: CausalInteraction[]) => arr.filter(i => {
      const k = i.kind === 'CADENA_DE_CONTROL' ? [i.championA + i.abilityA, i.championB + i.abilityB].sort().join('~') + i.kind : i.id;
      if (seen.has(k)) return false; seen.add(k); return true;
    });
    let rel = dedup(out);
    // Cadena de control: una sola por par, y solo si no hay algo causalmente más fuerte
    const chains = rel.filter(i => i.kind === 'CADENA_DE_CONTROL');
    const strong = rel.some(i => i.kind !== 'CADENA_DE_CONTROL' && i.tier <= 2);
    rel = rel.filter(i => i.kind !== 'CADENA_DE_CONTROL');
    if (!strong && chains.length) rel.push(chains.sort((x, y) => y.weight - x.weight || x.id.localeCompare(y.id))[0]);
    hit = [rel, dedup(rej)];
    cache.set(ck, hit);
  }
  return { relevant: hit[0], rejected: hit[1] };
}

/** Escanea el tablero completo. Importancia agregada = mejor + 30% de la segunda (no escala con la cantidad). */
export function scanBoardInteractions(allies: string[], enemies: string[], opts: { max?: number } = {}): InteractionScan {
  const all: CausalInteraction[] = [], rejected: CausalInteraction[] = [];
  for (let i = 0; i < allies.length; i++) for (let j = i + 1; j < allies.length; j++) {
    const r = evaluatePair(allies[i], allies[j], 'ALLY'); all.push(...r.relevant); rejected.push(...r.rejected);
  }
  for (const x of allies) for (const y of enemies) {
    const r = evaluatePair(x, y, 'ENEMY'); all.push(...r.relevant); rejected.push(...r.rejected);
    const r2 = evaluatePair(y, x, 'ENEMY'); all.push(...r2.relevant.map(i => ({ ...i }))); rejected.push(...r2.rejected);
  }
  const totals: Record<InteractionTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: rejected.length };
  for (const i of all) totals[i.tier]++;
  const ranked = [...all].sort((a, b) => b.weight - a.weight || a.tier - b.tier || a.id.localeCompare(b.id));
  const strategicImportance = +((ranked[0]?.weight ?? 0) + 0.3 * (ranked[1]?.weight ?? 0)).toFixed(3);
  return { relevant: ranked.slice(0, opts.max ?? 6), rejected, strategicImportance, totals };
}
