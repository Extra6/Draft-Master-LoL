import {
  compileDraftBoardIR,
  getCanonicalChampionIR,
  type CanonicalAbilityIR,
  type CanonicalChampionIR,
  type CCProtectionKind,
  type DraftBoardIR,
  type EvidenceSource,
  type SourcedField,
} from '../canonical';
import type { Side } from '../../types';
import type {
  AbilityKey,
  AbilityModel,
  CausalInteraction,
  InteractionScan,
  InteractionTier,
  ModelFact,
} from './types';

const TIER_WEIGHT: Record<InteractionTier, number> = { 1: 1, 2: 0.6, 3: 0.25, 4: 0.05, 5: 0 };
const HARD_CC_STATES = new Set([
  'STUN',
  'ROOT',
  'SUPPRESSION',
  'KNOCKUP',
  'POLYMORPH',
  'FEAR',
  'CHARM',
  'TAUNT',
  'SLEEP',
]);
const ALL_ABILITY_KEYS: AbilityKey[] = ['P', 'Q', 'W', 'E', 'R'];

const nm = (m: AbilityModel) => `${m.name} (${m.key})`;

function canonAbilityLabel(ir: CanonicalChampionIR, ab: CanonicalAbilityIR): string {
  const raw = ab.name.value !== 'UNKNOWN' ? ab.name.value : ir.championName;
  return `${raw} (${ab.key})`;
}

type Draft = Omit<
  CausalInteraction,
  'id' | 'relation' | 'championA' | 'abilityA' | 'championB' | 'abilityB' | 'weight' | 'layer' | 'sources' | 'limitations'
>;

function dedupFacts(arr: ModelFact[]): ModelFact[] {
  return arr.filter(
    (f, i, list) =>
      list.findIndex(
        x =>
          x.prop === f.prop &&
          x.value === f.value &&
          x.ref === f.ref &&
          x.source === f.source &&
          x.condition === f.condition
      ) === i
  );
}

function finalizeInteraction(
  id: string,
  rel: 'ALLY' | 'ENEMY',
  championA: string,
  abilityA: string,
  championB: string,
  abilityB: string,
  p: Draft,
  relied: ModelFact[] = [],
  reliedFields: Array<{ label: string; field: SourcedField<unknown> }> = []
): CausalInteraction {
  const reliedFacts = dedupFacts(relied);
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

  let hasUnknownOrConflictingField = false;
  for (const entry of reliedFields) {
    if (entry.field.status === 'UNKNOWN' || entry.field.value === 'UNKNOWN') {
      hasUnknownOrConflictingField = true;
      if (tier < 4) tier = 4;
      limitations.push(`Campo canónico ${entry.label} está marcado UNKNOWN (no se asume ausencia ni presencia)`);
    } else if (entry.field.status === 'CONFLICTING') {
      hasUnknownOrConflictingField = true;
      if (tier < 3) tier = 3;
      const rules = (entry.field.conflicts ?? []).map(c => c.resolutionRule).filter(Boolean);
      limitations.push(
        rules.length > 0
          ? `Conflicto de fuentes en ${entry.label}: ${rules[0]}`
          : `Conflicto de fuentes registrado en ${entry.label}`
      );
    }
  }

  if (tier === 4) limitations.push('Evidencia incompleta: no demuestra la interacción ni la descarta');
  if (tier === 3) limitations.push('Depende del contexto de la partida');

  const ease = 1 / Math.sqrt(p.difficulty);
  const weight = +(TIER_WEIGHT[tier] * (p.importance / 3) * ease).toFixed(3);
  const hasAnyUnverified = reliedFacts.some(f => f.validation === 'NO_VERIFICADO') || reliedFacts.some(f => f.confidence === 'BAJA');
  const hasCrossConfirmed = reliedFacts.some(f => f.validation === 'CONFIRMADO_POR_DOS_FUENTES');
  const layer = !hasAnyUnverified && !hasUnknownOrConflictingField && hasCrossConfirmed ? 'MECANICA_CONFIRMADA' : 'INFERENCIA_MECANICA';
  const sources = reliedFacts.slice(0, 8);
  return {
    id,
    relation: rel,
    championA,
    abilityA,
    championB,
    abilityB,
    weight,
    layer,
    ...p,
    tier,
    sources,
    limitations,
  };
}

function mk(rel: 'ALLY' | 'ENEMY', a: AbilityModel, b: AbilityModel, p: Draft, relied: ModelFact[] = []): CausalInteraction {
  return finalizeInteraction(
    `${rel}:${a.championId}${a.key}>${b.championId}${b.key}:${p.kind}`,
    rel,
    a.championId,
    nm(a),
    b.championId,
    nm(b),
    p,
    relied
  );
}

const hasCondition = (f: ModelFact) => Boolean(f.condition && f.condition !== 'PENDIENTE_VERIFICACION_DDRAGON');

function evidenceToModelFact(s: EvidenceSource): ModelFact {
  const val =
    s.rawValue === undefined
      ? 'true'
      : typeof s.rawValue === 'string'
      ? s.rawValue
      : JSON.stringify(s.rawValue);
  return {
    prop: s.prop ?? s.method,
    value: val,
    source:
      s.sourceId === 'DATA_DRAGON'
        ? 'DATA_DRAGON'
        : s.sourceId === 'CURATED_MODELS'
        ? 'ENRIQUECIMIENTO_MANUAL'
        : 'PERFIL_MECANICO',
    version: s.version,
    ref: s.ref,
    method: s.method,
    confidence: s.factConfidence ?? 'MEDIA',
    validation: s.factValidation ?? 'UNA_FUENTE',
    ...(s.condition ? { condition: s.condition } : {}),
  };
}

function factsFromSources(sources: EvidenceSource[], props?: string[]): ModelFact[] {
  const mapped = sources.map(evidenceToModelFact);
  if (!props) return mapped;
  return mapped.filter(f => props.includes(f.prop));
}

function syntheticFactsOf(m: AbilityModel, props: string[]): ModelFact[] {
  return m.facts.filter(f => props.includes(f.prop));
}

function hardCcOf(ab: CanonicalAbilityIR): string[] {
  if (ab.crowdControlApplied.states.value === 'UNKNOWN') return [];
  return ab.crowdControlApplied.states.value.filter(s => HARD_CC_STATES.has(s));
}

function allStatesOf(ab: CanonicalAbilityIR): string[] {
  if (ab.crowdControlApplied.states.value === 'UNKNOWN') return [];
  return ab.crowdControlApplied.states.value;
}

function requiresTargetStatesOf(ab: CanonicalAbilityIR): string[] {
  if (ab.activationConditions.value === 'UNKNOWN') return [];
  return ab.activationConditions.value
    .filter(c => c.startsWith('REQUIRES_TARGET_STATE:'))
    .map(c => c.slice('REQUIRES_TARGET_STATE:'.length));
}

function isProtectedFromDirectStop(prot: CCProtectionKind | 'UNKNOWN'): boolean {
  return prot === 'UNSTOPPABLE_DURING_CAST' || prot === 'TOTAL_IMMUNITY';
}

/* ─────────────── Reglas sobre CanonicalChampionIR (ruta de producción) ─────────────── */

function canonicalAllyRules(
  irA: CanonicalChampionIR,
  a: CanonicalAbilityIR,
  irB: CanonicalChampionIR,
  b: CanonicalAbilityIR,
  out: CausalInteraction[],
  rej: CausalInteraction[]
) {
  const dispA = a.crowdControlApplied.displacement.value !== 'UNKNOWN' ? a.crowdControlApplied.displacement.value : null;
  const zoneA = a.zone.value !== 'UNKNOWN' ? a.zone.value : null;
  const zoneB = b.zone.value !== 'UNKNOWN' ? b.zone.value : null;
  const hardCcA = hardCcOf(a);
  const hardCcB = hardCcOf(b);
  const statesA = allStatesOf(a);
  const lblA = canonAbilityLabel(irA, a);
  const lblB = canonAbilityLabel(irB, b);

  // R1: desplazamiento + borde/perímetro que controla al cruzar
  if (dispA && zoneB?.crossingStun) {
    const reliedR1 = [
      ...factsFromSources(a.crowdControlApplied.displacement.sources, ['DISPLACE_DIRECTION', 'DISPLACEMENT', 'STATUS']).filter(
        f => !hasCondition(f) && (f.prop !== 'STATUS' || f.value === 'DISPLACEMENT')
      ),
      ...factsFromSources(
        [...b.zone.sources, ...b.crowdControlApplied.states.sources],
        ['ZONE', 'STATUS']
      ).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || hardCcB.includes(f.value))),
    ];
    const reliedFieldsR1 = [
      { label: `${a.key}.displacement`, field: a.crowdControlApplied.displacement },
      { label: `${b.key}.zone`, field: b.zone },
      { label: `${b.key}.crowdControlApplied.states`, field: b.crowdControlApplied.states },
    ];
    const common = {
      kind: 'DESPLAZAMIENTO_A_BORDE',
      headline: `${lblA} puede empujar a un enemigo a través del borde de ${lblB}, que aturde al cruzarlo`,
      window: `El borde existe tras ${zoneB.delayedSeconds ?? '?'}s de retraso y dura ~${zoneB.durationSeconds ?? '?'}s`,
      importance: 2 as const,
      responses: ['El rival puede evitar el borde si no está alineado con la trayectoria', 'Una inmunidad a control (escudo de hechizos, inmunidad) anula el aturdimiento'],
    };
    if (dispA.direction === 'UNKNOWN') {
      out.push(
        finalizeInteraction(
          `ALLY:${irA.championId}${a.key}>${irB.championId}${b.key}:DESPLAZAMIENTO_A_BORDE`,
          'ALLY',
          irA.championId,
          lblA,
          irB.championId,
          lblB,
          {
            ...common,
            headline: `Hipótesis: ${lblA} podría empujar a un enemigo a través del borde de ${lblB}, pero faltan datos de dirección`,
            tier: 4,
            difficulty: 3,
            chain: [`${lblA} desplaza, pero los datos no indican dirección ni trayectoria`, `${lblB} aturde al cruzar el borde`],
            preconditions: ['Falta confirmar la dirección y distancia del desplazamiento'],
            executability: { success: 'Sin datos', trajectory: 'Dirección desconocida', collision: 'Depende del cruce del borde', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Sin datos' },
          },
          reliedR1,
          reliedFieldsR1
        )
      );
    } else if (dispA.direction === 'SOURCE_CHOSEN' || dispA.interruptible) {
      out.push(
        finalizeInteraction(
          `ALLY:${irA.championId}${a.key}>${irB.championId}${b.key}:DESPLAZAMIENTO_A_BORDE`,
          'ALLY',
          irA.championId,
          lblA,
          irB.championId,
          lblB,
          {
            ...common,
            tier: 3,
            difficulty: 3,
            chain: [`${lblA} lanza al objetivo en la dirección que elige su dueño`, `Si cruza el borde de ${lblB}, recibe el aturdimiento`],
            preconditions: ['Completar el lanzamiento sin ser interrumpido', 'Que el borde esté activo y alineado con la dirección elegida'],
            executability: { success: 'No garantizado: depende del cast completo', trajectory: 'Elegida por el lanzador, requiere alineación con el borde', collision: 'Aturde solo si el cruce ocurre', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Evitable interrumpiendo o esquivando el cast' },
          },
          reliedR1,
          reliedFieldsR1
        )
      );
    } else {
      const dirTxt = dispA.direction === 'AWAY_FROM_SOURCE' ? 'alejándolo de quien lo lanza' : 'acercándolo a quien lo lanza';
      const unknownDist = dispA.distance === 'UNKNOWN';
      out.push(
        finalizeInteraction(
          `ALLY:${irA.championId}${a.key}>${irB.championId}${b.key}:DESPLAZAMIENTO_A_BORDE`,
          'ALLY',
          irA.championId,
          lblA,
          irB.championId,
          lblB,
          {
            ...common,
            tier: unknownDist ? 3 : 2,
            difficulty: 2,
            chain: [`${lblA} desplaza al objetivo ${dirTxt}`, `Si la línea de desplazamiento atraviesa el borde de ${lblB}, el objetivo es aturdido`],
            preconditions: ['El objetivo debe estar dentro o junto al perímetro con el borde en la línea de desplazamiento', 'El borde ya debe estar formado', ...(unknownDist ? ['La distancia del desplazamiento no está en los datos: no se puede demostrar que alcance el borde'] : [])],
            executability: { success: dispA.sourceDashesToTarget ? 'Requiere llegar al objetivo (dash propio)' : 'Requiere impactar al objetivo', trajectory: `Dirección ${dispA.direction === 'AWAY_FROM_SOURCE' ? 'opuesta al lanzador' : 'hacia el lanzador'}: define de qué lado debe estar el borde`, collision: 'Aturde al cruzar el borde, no por chocar con él', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'El rival puede evitarlo saliendo de la línea o saltando antes de formarse el borde' },
          },
          reliedR1,
          reliedFieldsR1
        )
      );
    }
  }

  // R2: desplazamiento con estampa + terreno creado por aliado
  if (dispA?.wallStun && zoneB?.actsAsTerrain) {
    const reliedR2 = [
      ...factsFromSources(a.crowdControlApplied.displacement.sources, ['DISPLACEMENT', 'DISPLACE_DIRECTION', 'COLLISION_STUN', 'STATUS']).filter(
        f => !hasCondition(f) && (f.prop !== 'STATUS' || f.value === 'DISPLACEMENT' || hardCcA.includes(f.value))
      ),
      ...factsFromSources(b.zone.sources, ['ZONE']),
    ];
    out.push(
      finalizeInteraction(
        `ALLY:${irA.championId}${a.key}>${irB.championId}${b.key}:ESTAMPA_EN_TERRENO`,
        'ALLY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: 2,
          kind: 'ESTAMPA_EN_TERRENO',
          difficulty: 2,
          importance: 2,
          headline: `${lblA} puede estampar a un enemigo contra ${lblB}`,
          chain: [`${lblB} crea un obstáculo que cuenta como terreno`, `${lblA} empuja al objetivo contra él y lo aturde`],
          preconditions: ['El obstáculo debe estar en la línea de desplazamiento detrás del objetivo', 'Debe seguir activo'],
          responses: ['El rival puede evitar quedar entre la fuente y el obstáculo'],
          executability: { success: 'Requiere alcanzar al objetivo', trajectory: dispA.direction === 'SOURCE_CHOSEN' ? 'Elegida por el lanzador' : 'Opuesta al lanzador', collision: 'Aturde al chocar con terreno', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Parcialmente evitable' },
        },
        reliedR2,
        [
          { label: `${a.key}.displacement`, field: a.crowdControlApplied.displacement },
          { label: `${b.key}.zone`, field: b.zone },
        ]
      )
    );
  }

  // R3: reacciones a estados (p.ej. AIRBORNE) habilitadas por un aliado
  const reqStatesA = requiresTargetStatesOf(a);
  const knockupB = b.crowdControlApplied.appliesKnockup.value === true;
  if (reqStatesA.includes('AIRBORNE') && knockupB) {
    const bReliable = b.crowdControlApplied.reliable.value === true;
    const bAoe = b.crowdControlApplied.isAreaOfEffect.value === true;
    const direct = bReliable || bAoe;
    const reliedR3 = [
      ...factsFromSources(a.activationConditions.sources, ['REQUIRES_TARGET_STATE']),
      ...factsFromSources(b.crowdControlApplied.states.sources, ['STATUS']).filter(f => !hasCondition(f) && f.value === 'KNOCKUP'),
    ];
    out.push(
      finalizeInteraction(
        `ALLY:${irA.championId}${a.key}>${irB.championId}${b.key}:HABILITACION_AEREA`,
        'ALLY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: direct ? 1 : 2,
          kind: 'HABILITACION_AEREA',
          difficulty: direct ? 1 : 2,
          importance: 3,
          headline: `${lblB} deja al objetivo en el aire, que es la condición que ${lblA} necesita`,
          chain: [`${lblB} aplica derribo/elevación`, `Con el objetivo en el aire, ${lblA} cumple su requisito de activación`],
          preconditions: direct ? ['Impactar el derribo'] : ['Impactar el derribo, que no es fiable por sí solo'],
          window: 'Mientras dure el estado aéreo',
          responses: ['Inmunidad o cleanse antes de que impacte', 'Un objetivo ya inmune a derribo no cumple la condición'],
          executability: { success: direct ? 'Directo si el derribo conecta' : 'Condicional', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable por inmunidad a CC', avoidability: bAoe ? 'Difícil de evitar (área)' : 'Evitable' },
        },
        reliedR3,
        [
          { label: `${a.key}.activationConditions`, field: a.activationConditions },
          { label: `${b.key}.crowdControlApplied.states`, field: b.crowdControlApplied.states },
        ]
      )
    );
  }

  // R4: zona sin control duro junto a perímetro: contexto, no sinergia de CC
  if (zoneA && !zoneA.crossingStun && (zoneA.slows || zoneA.damages) && zoneB?.crossingStun) {
    const reliedR4 = [
      ...factsFromSources([...a.zone.sources, ...a.crowdControlApplied.states.sources], ['ZONE', 'STATUS']).filter(
        f => f.prop !== 'STATUS' || f.value === 'SLOW'
      ),
      ...factsFromSources([...b.zone.sources, ...b.crowdControlApplied.states.sources], ['ZONE', 'STATUS']).filter(
        f => !hasCondition(f) && (f.prop !== 'STATUS' || hardCcB.includes(f.value))
      ),
    ];
    out.push(
      finalizeInteraction(
        `ALLY:${irA.championId}${a.key}>${irB.championId}${b.key}:ZONA_Y_PERIMETRO`,
        'ALLY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: 3,
          kind: 'ZONA_Y_PERIMETRO',
          difficulty: 2,
          importance: 1,
          headline: `${lblA} castiga a quien se queda en el área; ${lblB} aturda solo al cruzar su borde`,
          chain: [`${lblA} ralentiza/daña en su zona (no aplica aturdimiento)`, `${lblB} aturda únicamente al cruzar el borde`],
          preconditions: ['Superposición espacial de ambas zonas', 'La ralentización dificulta salir del perímetro, no lo convierte en aturdimiento'],
          responses: ['El rival puede salir de la zona antes de que el perímetro se forme'],
          executability: { success: 'Ninguno de los dos efectos depende del otro', trajectory: 'No aplica', collision: 'No aplica', immunity: 'La ralentización no es bloqueada por inmunidad a CC duro', avoidability: 'Evitable' },
        },
        reliedR4
      )
    );
    rej.push(
      finalizeInteraction(
        `ALLY:${irA.championId}${a.key}>${irB.championId}${b.key}:ZONA_NO_ATURDE`,
        'ALLY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: 5,
          kind: 'ZONA_NO_ATURDE',
          difficulty: 1,
          importance: 1,
          headline: `${lblA} no aplica aturdimiento ni convierte la ralentización en control`,
          chain: [],
          preconditions: [],
          responses: [],
        },
        reliedR4
      )
    );
  }

  // R6: retraso de muerte condicionado a baja + habilidad que asegura/encadena bajas
  const delaysA = a.specialMechanics.delaysDeath.value !== 'UNKNOWN' ? a.specialMechanics.delaysDeath.value : null;
  const resetB = b.specialMechanics.takedownReset.value === true;
  if (delaysA?.savesOnTakedown && resetB && irA.normalizedId !== irB.normalizedId) {
    const reliedR6 = [
      ...factsFromSources(a.specialMechanics.delaysDeath.sources, ['DELAYSDEATH']),
      ...factsFromSources(b.specialMechanics.takedownReset.sources, ['TAKEDOWNRESET']),
    ];
    out.push(
      finalizeInteraction(
        `ALLY:${irA.championId}${a.key}>${irB.championId}${b.key}:SALVACION_POR_BAJA`,
        'ALLY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: 3,
          kind: 'SALVACION_POR_BAJA',
          difficulty: 2,
          importance: 3,
          headline: `${lblA} retrasa la muerte de ${irB.championId}; si ${lblB} consigue una baja en la ventana, sobrevive y puede encadenar otra`,
          chain: [`${lblA} retrasa la muerte del aliado durante la ventana`, `${lblB} puede asegurar una baja (reinicia su enfriamiento)`, 'La baja salva al aliado y habilita seguir peleando'],
          preconditions: [`${irB.championId} debe tener objetivos al alcance durante la ventana`, 'Requiere ejecutar la baja antes de que la ventana termine'],
          responses: ['Enfocar a otro objetivo y dejar morir tras la ventana', 'Control o corte de daño sobre el aliado antes de que consiga la baja', 'Mantener objetivos fuera de alcance'],
          executability: { success: 'Depende de que la baja sea alcanzable en la ventana', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable', avoidability: 'Evitable' },
        },
        reliedR6
      )
    );
  }

  // R5: cadena de controles duros: situacional, nunca sinergia automática
  if (hardCcA.length && hardCcB.length && a.key !== 'P' && b.key !== 'P' && !zoneA?.crossingStun && !zoneB?.crossingStun) {
    const reliedR5 = [
      ...factsFromSources(a.crowdControlApplied.states.sources, ['STATUS']).filter(f => !hasCondition(f) && hardCcA.includes(f.value)),
      ...factsFromSources(b.crowdControlApplied.states.sources, ['STATUS']).filter(f => !hasCondition(f) && hardCcB.includes(f.value)),
    ];
    out.push(
      finalizeInteraction(
        `ALLY:${irA.championId}${a.key}>${irB.championId}${b.key}:CADENA_DE_CONTROL`,
        'ALLY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: 3,
          kind: 'CADENA_DE_CONTROL',
          difficulty: 2,
          importance: 2,
          headline: `${lblA} y ${lblB} pueden encadenar control si ambos conectan`,
          chain: [`${lblA} aplica ${hardCcA.join('/')}`, `${lblB} aplica ${hardCcB.join('/')}`],
          preconditions: ['Ambos deben conectar en la misma ventana', 'Los controles de un mismo tipo pueden no acumularse'],
          responses: ['Cleanse / inmunidad / evitar el primer control'],
          executability: { success: 'Cada control depende de su propio impacto', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable', avoidability: 'Evitable' },
        },
        reliedR5,
        [
          { label: `${a.key}.crowdControlApplied.states`, field: a.crowdControlApplied.states },
          { label: `${b.key}.crowdControlApplied.states`, field: b.crowdControlApplied.states },
        ]
      )
    );
  }

  // Preservar incertidumbre explícita cuando la zona crea contexto de UNKNOWN sin asumir daño o CC inexistente
  void statesA;
}

function canonicalEnemyRules(
  irA: CanonicalChampionIR,
  a: CanonicalAbilityIR,
  irB: CanonicalChampionIR,
  b: CanonicalAbilityIR,
  out: CausalInteraction[],
  rej: CausalInteraction[]
) {
  // `a` pertenece a quien responde; `b` es la habilidad rival evaluada a nivel de habilidad concreta.
  const zoneA = a.zone.value !== 'UNKNOWN' ? a.zone.value : null;
  const hardCcA = hardCcOf(a);
  const hardCcB = hardCcOf(b);
  const bProt = b.ccProtection.kind.value;
  const bMobKinds = b.mobility.kinds.value === 'UNKNOWN' ? [] : b.mobility.kinds.value;
  const bHasStoppableDash =
    b.mobility.interruptibleByAntiDash.value === true &&
    bMobKinds.some(k => k === 'DASH' || k === 'TERRAIN_LEAP') &&
    !bMobKinds.includes('UNSTOPPABLE_CHARGE') &&
    !isProtectedFromDirectStop(bProt);
  const lblA = canonAbilityLabel(irA, a);
  const lblB = canonAbilityLabel(irB, b);

  // E1: zona que intercepta desplazamientos propios (dash/salto) del rival — excluye BLINK y habilidades con protección imparable/inmune en ESE slot
  const aInterceptsDashes = a.crowdControlApplied.interceptsDashes.value === true || Boolean(zoneA?.interceptsDashes);
  if (aInterceptsDashes && bHasStoppableDash) {
    const effects = zoneA?.onIntercept ?? [];
    const effTxt = effects.length
      ? `; según los datos oficiales, el intento interceptado produce: ${effects.map(e => e.replace('STATUS:', '').replace('DAMAGE:', 'daño ').toLowerCase()).join(', ')}`
      : '; los datos no especifican efectos adicionales';
    const reliedE1 = [
      ...factsFromSources([...a.crowdControlApplied.interceptsDashes.sources, ...a.zone.sources], ['INTERCEPTS_DASHES', 'STATUS', 'DAMAGE']),
      ...factsFromSources(b.mobility.kinds.sources, ['DASHES_SELF', 'SELFDASH']),
    ];
    out.push(
      finalizeInteraction(
        `ENEMY:${irA.championId}${a.key}>${irB.championId}${b.key}:INTERCEPTACION_DE_DESPLAZAMIENTO`,
        'ENEMY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: 2,
          kind: 'INTERCEPTACION_DE_DESPLAZAMIENTO',
          difficulty: 1,
          importance: 2,
          headline: `${lblA} puede interceptar ${lblB} si el desplazamiento ocurre dentro de su zona${effTxt}`,
          chain: [`${lblB} mueve a su dueño (dash)`, `${lblA} proyecta una zona que detiene dashes enemigos`, 'El desplazamiento se interrumpe', ...effects.map(e => `Efecto atribuido al intento interceptado: ${e}`)],
          preconditions: ['El dash debe iniciarse o atravesar la zona mientras está activa', `${lblA} debe estar disponible`, 'Los efectos solo aplican si el dash es realmente detenido'],
          window: `Mientras la zona de ${lblA} esté activa`,
          responses: ['Iniciar el dash desde fuera de la zona o esperar a que expire', 'Forzar a gastar la habilidad antes', 'Usar movilidad tipo blink o imparable si el kit dispone de ella'],
          executability: { success: 'Condicionado a posición y a que el dash entre en la zona', trajectory: 'El dash debe atravesar la zona', collision: 'No aplica', immunity: 'Esta habilidad no posee protección imparable durante el dash', avoidability: 'Evitable respetando el área' },
        },
        reliedE1,
        [
          { label: `${a.key}.crowdControlApplied.interceptsDashes`, field: a.crowdControlApplied.interceptsDashes },
          { label: `${b.key}.mobility.interruptibleByAntiDash`, field: b.mobility.interruptibleByAntiDash },
        ]
      )
    );
  }

  // E2: perímetro que aturde al cruzar contra dash que cruza el borde — excluye blinks y dashes imparables/inmunes
  if (zoneA?.crossingStun && bHasStoppableDash) {
    const reliedE2 = [
      ...factsFromSources([...a.zone.sources, ...a.crowdControlApplied.states.sources], ['ZONE', 'STATUS']).filter(
        f => !hasCondition(f) && (f.prop !== 'STATUS' || hardCcA.includes(f.value))
      ),
      ...factsFromSources(b.mobility.kinds.sources, ['DASHES_SELF', 'SELFDASH']),
    ];
    out.push(
      finalizeInteraction(
        `ENEMY:${irA.championId}${a.key}>${irB.championId}${b.key}:CASTIGO_DE_CRUCE`,
        'ENEMY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: 3,
          kind: 'CASTIGO_DE_CRUCE',
          difficulty: 2,
          importance: 1,
          headline: `${lblA} puede castigar un ${lblB} cuyo dash cruce el borde`,
          chain: [`${lblB} mueve a su dueño`, `Si cruza el borde de ${lblA} queda aturdido`],
          preconditions: ['El perímetro debe estar formado y el dash debe cruzarlo'],
          responses: ['No dashear a través del borde; esperar a que expire'],
          executability: { success: 'Depende de la trayectoria del dash', trajectory: 'Cruce del borde', collision: 'Aturde al cruzar', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Evitable' },
        },
        reliedE2,
        [
          { label: `${a.key}.zone`, field: a.zone },
          { label: `${b.key}.mobility.kinds`, field: b.mobility.kinds },
        ]
      )
    );
  }

  // E3: guardia de CC por habilidad contra habilidades de control (p.ej. SPELL_PARRY)
  const aProt = a.ccProtection.kind.value;
  if (aProt === 'SPELL_PARRY' && hardCcB.length) {
    const winSec = a.ccProtection.windowSeconds.value !== 'UNKNOWN' ? a.ccProtection.windowSeconds.value : null;
    const returnsStun = a.ccProtection.returnsStunToSource.value === true;
    const reliedE3 = [
      ...factsFromSources(a.ccProtection.kind.sources, ['CCGUARD', 'SPELL_SHIELD', 'UNSTOPPABLE']),
      ...factsFromSources(a.ccProtection.windowSeconds.sources, ['CCGUARD']),
      ...factsFromSources(b.crowdControlApplied.states.sources, ['STATUS']).filter(f => !hasCondition(f) && hardCcB.includes(f.value)),
    ];
    out.push(
      finalizeInteraction(
        `ENEMY:${irA.championId}${a.key}>${irB.championId}${b.key}:PARADA_DE_CONTROL`,
        'ENEMY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: 3,
          kind: 'PARADA_DE_CONTROL',
          difficulty: 3,
          importance: 2,
          headline: `${lblA} puede bloquear ${lblB}${returnsStun ? ' y devolver aturdimiento' : ''} si acierta la ventana`,
          chain: [
            `${lblA} abre una ventana de ${winSec ?? '?'}s`,
            `Si ${lblB} golpea dentro de la ventana, el control se bloquea`,
            ...(returnsStun ? ['La fuente recibe el aturdimiento de vuelta'] : []),
          ],
          preconditions: ['Anticipar el momento del impacto', 'Estar al alcance del lanzamiento'],
          window: `${winSec ?? '?'}s`,
          responses: ['Retrasar el control hasta que termine la ventana', 'Usar un control que no sea de impacto único'],
          executability: { success: 'Exige timing preciso', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Funciona como inmunidad temporal acotada a esta habilidad', avoidability: 'Contrajuego por timing' },
        },
        reliedE3,
        [
          { label: `${a.key}.ccProtection.kind`, field: a.ccProtection.kind },
          { label: `${b.key}.crowdControlApplied.states`, field: b.crowdControlApplied.states },
        ]
      )
    );
  }

  // E5: interrupción dedicada de canalizaciones sin depender de silencio ni aturdimiento
  if (
    a.channeling.interruptsEnemyChannel.value === true &&
    b.channeling.isChanneled.value === true &&
    b.channeling.canBeInterrupted.value === true &&
    !isProtectedFromDirectStop(bProt)
  ) {
    const reliedE5 = [
      ...factsFromSources(a.channeling.interruptsEnemyChannel.sources, ['INTERRUPTS_CHANNEL', 'INTERRUPTS_TARGET']),
      ...factsFromSources(b.channeling.isChanneled.sources, ['CHANNELED', 'CHANNELED_SPELL']),
    ];
    out.push(
      finalizeInteraction(
        `ENEMY:${irA.championId}${a.key}>${irB.championId}${b.key}:INTERRUPCION_DE_CANALIZACION`,
        'ENEMY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: 2,
          kind: 'INTERRUPCION_DE_CANALIZACION',
          difficulty: 1,
          importance: 3,
          headline: `${lblA} interrumpe directamente la canalización de ${lblB} sin depender de silencio`,
          chain: [`${lblB} inicia su canalización`, `${lblA} aplica corte de canalización al impactar`, `Se cancela ${lblB}`],
          preconditions: [`${lblA} debe estar disponible durante el inicio de la canalización`],
          window: 'Durante el tiempo de canalización',
          responses: ['Esperar a que se gaste la herramienta de interrupción o cubrirse con escudo de hechizos'],
          executability: { success: 'Directo al impactar durante la canalización', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable por escudo de hechizos o inmunidad', avoidability: 'Contrajuego por secuencia de enfriamientos' },
        },
        reliedE5,
        [
          { label: `${a.key}.channeling.interruptsEnemyChannel`, field: a.channeling.interruptsEnemyChannel },
          { label: `${b.key}.channeling.canBeInterrupted`, field: b.channeling.canBeInterrupted },
        ]
      )
    );
  }

  // E4: se descarta (tier 5) que una zona sin control "aturda" o habilite estado aéreo
  const reqStatesB = requiresTargetStatesOf(b);
  if (zoneA && !zoneA.crossingStun && !hardCcA.length && (zoneA.slows || zoneA.damages) && reqStatesB.includes('AIRBORNE')) {
    const reliedE4 = [
      ...factsFromSources([...a.zone.sources, ...a.crowdControlApplied.states.sources], ['ZONE', 'STATUS']),
      ...factsFromSources(b.activationConditions.sources, ['REQUIRES_TARGET_STATE']),
    ];
    rej.push(
      finalizeInteraction(
        `ENEMY:${irA.championId}${a.key}>${irB.championId}${b.key}:ZONA_NO_HABILITA`,
        'ENEMY',
        irA.championId,
        lblA,
        irB.championId,
        lblB,
        {
          tier: 5,
          kind: 'ZONA_NO_HABILITA',
          difficulty: 1,
          importance: 1,
          headline: `${lblA} no deja al objetivo en el aire: no habilita ${lblB}`,
          chain: [],
          preconditions: [],
          responses: [],
        },
        reliedE4
      )
    );
  }
}

/* ─────────────── Compatibilidad sintética sobre AbilityModel[] (tests metamórficos) ─────────────── */

function allyRules(a: AbilityModel, b: AbilityModel, out: CausalInteraction[], rej: CausalInteraction[]) {
  if (a.displacement && b.zone?.crossingStun) {
    const d = a.displacement;
    const ring = nm(b);
    const reliedR1 = [
      ...syntheticFactsOf(a, ['DISPLACE_DIRECTION', 'DISPLACEMENT', 'STATUS']).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || f.value === 'DISPLACEMENT')),
      ...syntheticFactsOf(b, ['ZONE', 'STATUS']).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || b.hardCc.includes(f.value))),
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
        preconditions: ['El objetivo debe estar dentro o junto al perímetro con el borde en la línea de desplazamiento', 'El borde ya debe estar formado', ...(unknownDist ? ['La distancia del desplazamiento no está en los datos: no se puede demostrar que alcance el borde'] : [])],
        executability: { success: d.sourceDashesToTarget ? 'Requiere llegar al objetivo (dash propio)' : 'Requiere impactar al objetivo', trajectory: `Dirección ${d.direction === 'AWAY_FROM_SOURCE' ? 'opuesta al lanzador' : 'hacia el lanzador'}: define de qué lado debe estar el borde`, collision: 'Aturde al cruzar el borde, no por chocar con él', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'El rival puede evitarlo saliendo de la línea o saltando antes de formarse el borde' } }, reliedR1));
    }
  }
  if (a.displacement?.wallStun && b.zone?.actsAsTerrain) {
    const reliedR2 = [
      ...syntheticFactsOf(a, ['DISPLACEMENT', 'DISPLACE_DIRECTION', 'COLLISION_STUN', 'STATUS']).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || f.value === 'DISPLACEMENT' || a.hardCc.includes(f.value))),
      ...syntheticFactsOf(b, ['ZONE']),
    ];
    out.push(mk('ALLY', a, b, { tier: 2, kind: 'ESTAMPA_EN_TERRENO', difficulty: 2, importance: 2,
      headline: `${nm(a)} puede estampar a un enemigo contra ${nm(b)}`,
      chain: [`${nm(b)} crea un obstáculo que cuenta como terreno`, `${nm(a)} empuja al objetivo contra él y lo aturde`],
      preconditions: ['El obstáculo debe estar en la línea de desplazamiento detrás del objetivo', 'Debe seguir activo'],
      responses: ['El rival puede evitar quedar entre la fuente y el obstáculo'],
      executability: { success: 'Requiere alcanzar al objetivo', trajectory: a.displacement.direction === 'SOURCE_CHOSEN' ? 'Elegida por el lanzador' : 'Opuesta al lanzador', collision: 'Aturde al chocar con terreno', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Parcialmente evitable' } }, reliedR2));
  }
  if (a.requiresTargetState?.includes('AIRBORNE') && b.appliesKnockup) {
    const direct = b.reliable || b.aoe;
    const reliedR3 = [
      ...syntheticFactsOf(a, ['REQUIRES_TARGET_STATE']),
      ...syntheticFactsOf(b, ['STATUS']).filter(f => !hasCondition(f) && f.value === 'KNOCKUP'),
    ];
    out.push(mk('ALLY', a, b, { tier: direct ? 1 : 2, kind: 'HABILITACION_AEREA', difficulty: direct ? 1 : 2, importance: 3,
      headline: `${nm(b)} deja al objetivo en el aire, que es la condición que ${nm(a)} necesita`,
      chain: [`${nm(b)} aplica derribo/elevación`, `Con el objetivo en el aire, ${nm(a)} cumple su requisito de activación`],
      preconditions: direct ? ['Impactar el derribo'] : ['Impactar el derribo, que no es fiable por sí solo'],
      window: 'Mientras dure el estado aéreo',
      responses: ['Inmunidad o cleanse antes de que impacte', 'Un objetivo ya inmune a derribo no cumple la condición'],
      executability: { success: direct ? 'Directo si el derribo conecta' : 'Condicional', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable por inmunidad a CC', avoidability: b.aoe ? 'Difícil de evitar (área)' : 'Evitable' } }, reliedR3));
  }
  if (a.zone && !a.zone.crossingStun && (a.zone.slows || a.zone.damages) && b.zone?.crossingStun) {
    const reliedR4 = [
      ...syntheticFactsOf(a, ['ZONE', 'STATUS']).filter(f => f.prop !== 'STATUS' || f.value === 'SLOW'),
      ...syntheticFactsOf(b, ['ZONE', 'STATUS']).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || b.hardCc.includes(f.value))),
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
  if (a.delaysDeath?.savesOnTakedown && b.takedownReset && a.championId !== b.championId) {
    const reliedR6 = [...syntheticFactsOf(a, ['DELAYSDEATH']), ...syntheticFactsOf(b, ['TAKEDOWNRESET'])];
    out.push(mk('ALLY', a, b, { tier: 3, kind: 'SALVACION_POR_BAJA', difficulty: 2, importance: 3,
      headline: `${nm(a)} retrasa la muerte de ${b.championId}; si ${nm(b)} consigue una baja en la ventana, sobrevive y puede encadenar otra`,
      chain: [`${nm(a)} retrasa la muerte del aliado durante la ventana`, `${nm(b)} puede asegurar una baja (reinicia su enfriamiento)`, 'La baja salva al aliado y habilita seguir peleando'],
      preconditions: [`${b.championId} debe tener objetivos al alcance durante la ventana`, 'Requiere ejecutar la baja antes de que la ventana termine'],
      responses: ['Enfocar a otro objetivo y dejar morir tras la ventana', 'Control o corte de daño sobre el aliado antes de que consiga la baja', 'Mantener objetivos fuera de alcance'],
      executability: { success: 'Depende de que la baja sea alcanzable en la ventana', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable', avoidability: 'Evitable' } }, reliedR6));
  }
  if (a.hardCc.length && b.hardCc.length && a.key !== 'P' && b.key !== 'P' && !a.zone?.crossingStun && !b.zone?.crossingStun) {
    const reliedR5 = [
      ...syntheticFactsOf(a, ['STATUS']).filter(f => !hasCondition(f) && a.hardCc.includes(f.value)),
      ...syntheticFactsOf(b, ['STATUS']).filter(f => !hasCondition(f) && b.hardCc.includes(f.value)),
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
  if (a.zone?.interceptsDashes && b.selfDash && b.ccGuard?.mode !== 'UNSTOPPABLE' && b.ccGuard?.mode !== 'IMMUNE') {
    const effects = a.zone.onIntercept ?? [];
    const effTxt = effects.length ? `; según los datos oficiales, el intento interceptado produce: ${effects.map(e => e.replace('STATUS:', '').replace('DAMAGE:', 'daño ').toLowerCase()).join(', ')}` : '; los datos no especifican efectos adicionales';
    const reliedE1 = [
      ...syntheticFactsOf(a, ['INTERCEPTS_DASHES', 'STATUS', 'DAMAGE']),
      ...syntheticFactsOf(b, ['DASHES_SELF', 'SELFDASH']),
    ];
    out.push(mk('ENEMY', a, b, { tier: 2, kind: 'INTERCEPTACION_DE_DESPLAZAMIENTO', difficulty: 1, importance: 2,
      headline: `${nm(a)} puede interceptar ${nm(b)} si el desplazamiento ocurre dentro de su zona${effTxt}`,
      chain: [`${nm(b)} mueve a su dueño (dash)`, `${nm(a)} proyecta una zona que detiene dashes enemigos`, 'El desplazamiento se interrumpe', ...effects.map(e => `Efecto atribuido al intento interceptado: ${e}`)],
      preconditions: ['El dash debe iniciarse o atravesar la zona mientras está activa', `${nm(a)} debe estar disponible`, 'Los efectos solo aplican si el dash es realmente detenido'],
      window: `Mientras la zona de ${nm(a)} esté activa`,
      responses: ['Iniciar el dash desde fuera de la zona o esperar a que expire', 'Forzar a gastar la habilidad antes', 'Usar movilidad no catalogada como dash si existe'],
      executability: { success: 'Condicionado a posición y a que el dash entre en la zona', trajectory: 'El dash debe atravesar la zona', collision: 'No aplica', immunity: 'Esta habilidad no posee protección imparable durante el dash', avoidability: 'Evitable respetando el área' } }, reliedE1));
  }
  if (a.zone?.crossingStun && b.selfDash && b.ccGuard?.mode !== 'UNSTOPPABLE' && b.ccGuard?.mode !== 'IMMUNE') {
    const reliedE2 = [
      ...syntheticFactsOf(a, ['ZONE', 'STATUS']).filter(f => !hasCondition(f) && (f.prop !== 'STATUS' || a.hardCc.includes(f.value))),
      ...syntheticFactsOf(b, ['DASHES_SELF', 'SELFDASH']),
    ];
    out.push(mk('ENEMY', a, b, { tier: 3, kind: 'CASTIGO_DE_CRUCE', difficulty: 2, importance: 1,
      headline: `${nm(a)} puede castigar un ${nm(b)} cuyo dash cruce el borde`,
      chain: [`${nm(b)} mueve a su dueño`, `Si cruza el borde de ${nm(a)} queda aturdido`],
      preconditions: ['El perímetro debe estar formado y el dash debe cruzarlo'],
      responses: ['No dashear a través del borde; esperar a que expire'],
      executability: { success: 'Depende de la trayectoria del dash', trajectory: 'Cruce del borde', collision: 'Aturde al cruzar', immunity: 'Bloqueable por inmunidad a CC', avoidability: 'Evitable' } }, reliedE2));
  }
  if (a.ccGuard && b.hardCc.length) {
    const g = a.ccGuard;
    const reliedE3 = [
      ...syntheticFactsOf(a, ['CCGUARD', 'SPELL_SHIELD', 'UNSTOPPABLE']),
      ...syntheticFactsOf(b, ['STATUS']).filter(f => !hasCondition(f) && b.hardCc.includes(f.value)),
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
  }
  if (a.interruptsChannel && b.channeled?.canBeInterrupted && b.ccGuard?.mode !== 'UNSTOPPABLE' && b.ccGuard?.mode !== 'IMMUNE') {
    const reliedE5 = [
      ...syntheticFactsOf(a, ['INTERRUPTS_CHANNEL', 'INTERRUPTS_TARGET']),
      ...syntheticFactsOf(b, ['CHANNELED', 'CHANNELED_SPELL']),
    ];
    out.push(mk('ENEMY', a, b, { tier: 2, kind: 'INTERRUPCION_DE_CANALIZACION', difficulty: 1, importance: 3,
      headline: `${nm(a)} interrumpe directamente la canalización de ${nm(b)} sin depender de silencio`,
      chain: [`${nm(b)} inicia su canalización`, `${nm(a)} aplica corte de canalización al impactar`, `Se cancela ${nm(b)}`],
      preconditions: [`${nm(a)} debe estar disponible durante el inicio de la canalización`],
      window: 'Durante el tiempo de canalización',
      responses: ['Esperar a que se gaste la herramienta de interrupción o cubrirse con escudo de hechizos'],
      executability: { success: 'Directo al impactar durante la canalización', trajectory: 'No aplica', collision: 'No aplica', immunity: 'Bloqueable por escudo de hechizos o inmunidad', avoidability: 'Contrajuego por secuencia de enfriamientos' } }, reliedE5));
  }
  if (a.zone && !a.zone.crossingStun && !a.hardCc.length && (a.zone.slows || a.zone.damages) && b.requiresTargetState?.includes('AIRBORNE')) {
    const reliedE4 = [
      ...syntheticFactsOf(a, ['ZONE', 'STATUS']),
      ...syntheticFactsOf(b, ['REQUIRES_TARGET_STATE']),
    ];
    rej.push(mk('ENEMY', a, b, { tier: 5, kind: 'ZONA_NO_HABILITA', difficulty: 1, importance: 1,
      headline: `${nm(a)} no deja al objetivo en el aire: no habilita ${nm(b)}`, chain: [], preconditions: [], responses: [] }, reliedE4));
  }
}

function finalizePairResults(out: CausalInteraction[], rej: CausalInteraction[]): { relevant: CausalInteraction[]; rejected: CausalInteraction[] } {
  const seen = new Set<string>();
  const dedup = (arr: CausalInteraction[]) => arr.filter(i => {
    const k = i.kind === 'CADENA_DE_CONTROL' ? [i.championA + i.abilityA, i.championB + i.abilityB].sort().join('~') + i.kind : i.id;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  let rel = dedup(out);
  const chains = rel.filter(i => i.kind === 'CADENA_DE_CONTROL');
  const strong = rel.some(i => i.kind !== 'CADENA_DE_CONTROL' && i.tier <= 2);
  rel = rel.filter(i => i.kind !== 'CADENA_DE_CONTROL');
  if (!strong && chains.length) rel.push(chains.sort((x, y) => y.weight - x.weight || x.id.localeCompare(y.id))[0]);
  return { relevant: rel, rejected: dedup(rej) };
}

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
  return finalizePairResults(out, rej);
}

export function evaluateCanonicalPair(
  irA: CanonicalChampionIR,
  irB: CanonicalChampionIR,
  relation: 'ALLY' | 'ENEMY'
): { relevant: CausalInteraction[]; rejected: CausalInteraction[] } {
  const out: CausalInteraction[] = [], rej: CausalInteraction[] = [];
  for (const ka of ALL_ABILITY_KEYS) {
    const a = irA.abilities[ka];
    for (const kb of ALL_ABILITY_KEYS) {
      const b = irB.abilities[kb];
      if (relation === 'ALLY') {
        canonicalAllyRules(irA, a, irB, b, out, rej);
        canonicalAllyRules(irB, b, irA, a, out, rej);
      } else {
        canonicalEnemyRules(irA, a, irB, b, out, rej);
      }
    }
  }
  return finalizePairResults(out, rej);
}

const cache = new Map<string, CausalInteraction[][]>();

export function clearInteractionDeriverCache(): void {
  cache.clear();
}

export function evaluatePair(champA: string, champB: string, relation: 'ALLY' | 'ENEMY'): { relevant: CausalInteraction[]; rejected: CausalInteraction[] } {
  const irA = getCanonicalChampionIR(champA);
  const irB = getCanonicalChampionIR(champB);
  const ck = `${relation}:${irA.normalizedId}|${irB.normalizedId}`;
  let hit = cache.get(ck);
  if (!hit) {
    const res = evaluateCanonicalPair(irA, irB, relation);
    hit = [res.relevant, res.rejected];
    cache.set(ck, hit);
  }
  return { relevant: hit[0], rejected: hit[1] };
}

function scanCanonicalIRTeams(
  allies: CanonicalChampionIR[],
  enemies: CanonicalChampionIR[],
  opts: { max?: number } = {}
): InteractionScan {
  const sortedAllies = [...allies].sort((a, b) => a.championId.localeCompare(b.championId));
  const sortedEnemies = [...enemies].sort((a, b) => a.championId.localeCompare(b.championId));
  const all: CausalInteraction[] = [], rejected: CausalInteraction[] = [];
  for (let i = 0; i < sortedAllies.length; i++) for (let j = i + 1; j < sortedAllies.length; j++) {
    const r = evaluatePair(sortedAllies[i].championId, sortedAllies[j].championId, 'ALLY');
    all.push(...r.relevant);
    rejected.push(...r.rejected);
  }
  for (const x of sortedAllies) for (const y of sortedEnemies) {
    const r = evaluatePair(x.championId, y.championId, 'ENEMY');
    all.push(...r.relevant);
    rejected.push(...r.rejected);
    const r2 = evaluatePair(y.championId, x.championId, 'ENEMY');
    all.push(...r2.relevant.map(i => ({ ...i })));
    rejected.push(...r2.rejected);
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

/** Escanea el tablero completo desde CanonicalChampionIR. Importancia agregada = mejor + 30% de la segunda. */
export function scanBoardInteractions(allies: string[], enemies: string[], opts: { max?: number } = {}): InteractionScan {
  return scanCanonicalIRTeams(
    allies.map(id => getCanonicalChampionIR(id)),
    enemies.map(id => getCanonicalChampionIR(id)),
    opts
  );
}

export interface DraftBoardInteractionScan extends InteractionScan {
  boardKey: string;
  perspective: Side;
  partialBoardUncertainty: {
    allyEmptySlots: number;
    enemyEmptySlots: number;
    allyUnconfirmedRoles: number;
    enemyUnresolvedRoles: number;
    canProveEnemyThreatAbsent: boolean;
    unknownMechanicsCount: number;
    conflictingMechanicsCount: number;
  };
}

/**
 * Consumidor directo de DraftBoardIR: razona sobre los campeones ya resueltos en los slots
 * del tablero sin interpretar slots vacíos como ausencia de amenazas rivales.
 */
export function scanDraftBoardInteractions(
  board: DraftBoardIR,
  perspective: Side,
  opts: { max?: number } = {}
): DraftBoardInteractionScan {
  const allySide = perspective === 'BLUE' ? board.blue : board.red;
  const enemySide = perspective === 'BLUE' ? board.red : board.blue;
  const allies = allySide.slots.map(s => s.champion).filter((c): c is CanonicalChampionIR => Boolean(c));
  const enemies = enemySide.slots.map(s => s.champion).filter((c): c is CanonicalChampionIR => Boolean(c));
  const base = scanCanonicalIRTeams(allies, enemies, opts);
  return {
    ...base,
    boardKey: board.boardKey,
    perspective,
    partialBoardUncertainty: {
      allyEmptySlots: allySide.emptySlotCount,
      enemyEmptySlots: enemySide.emptySlotCount,
      allyUnconfirmedRoles: allySide.unconfirmedRolesCount,
      enemyUnresolvedRoles: enemySide.unconfirmedRolesCount,
      canProveEnemyThreatAbsent: !enemySide.emptySlotUncertainty.hasEmptySlots,
      unknownMechanicsCount:
        allySide.epistemicSummary.unknownMechanicsCount + enemySide.epistemicSummary.unknownMechanicsCount,
      conflictingMechanicsCount:
        allySide.epistemicSummary.conflictingMechanicsCount + enemySide.epistemicSummary.conflictingMechanicsCount,
    },
  };
}

export function scanDraftStateInteractions(
  draft: Parameters<typeof compileDraftBoardIR>[0],
  perspective: Side,
  opts: { max?: number } = {}
): DraftBoardInteractionScan {
  return scanDraftBoardInteractions(compileDraftBoardIR(draft), perspective, opts);
}

export interface CanonicalProtectionAssessment {
  defenderId: string;
  attackerId: string;
  hasSustainedCCImmunity: boolean;
  sustainedCCImmunityKeys: AbilityKey[];
  unstoppableCastKeys: AbilityKey[];
  unstoppableChargeKeys: AbilityKey[];
  parryKeys: AbilityKey[];
  spellShieldKeys: AbilityKey[];
  allySpellShieldKeys: AbilityKey[];
  selfOnlySpellShieldKeys: AbilityKey[];
  passiveAbsorptionKeys: AbilityKey[];
  invulnerabilityKeys: AbilityKey[];
  untargetabilityKeys: AbilityKey[];
  cleanseKeys: AbilityKey[];
  deathPreventionKeys: AbilityKey[];
  stoppableDashKeys: AbilityKey[];
  blinkKeys: AbilityKey[];
  interruptibleChannelKeys: AbilityKey[];
  attackerAntiDashKeys: AbilityKey[];
  attackerChannelInterruptKeys: AbilityKey[];
  attackerSilenceKeys: AbilityKey[];
  interceptedDashKeys: AbilityKey[];
  immuneDashOrChargeKeys: AbilityKey[];
  nonInterceptedBlinkKeys: AbilityKey[];
  interruptedChannelKeys: AbilityKey[];
  silenceOnlyChannelRiskKeys: AbilityKey[];
  unknownOrConflictingFields: string[];
}

/**
 * Evaluación mecánica estructurada por habilidad (nunca a nivel global de campeón)
 * de defensas, movilidad, escudos de hechizo, invulnerabilidad, intargetabilidad e interrupciones.
 */
export function assessCanonicalProtectionVsThreat(
  defender: CanonicalChampionIR,
  attacker: CanonicalChampionIR
): CanonicalProtectionAssessment {
  const defAbilities = ALL_ABILITY_KEYS.map(k => defender.abilities[k]);
  const atkAbilities = ALL_ABILITY_KEYS.map(k => attacker.abilities[k]);

  const atkAntiDashKeys = atkAbilities
    .filter(
      a =>
        a.crowdControlApplied.interceptsDashes.value === true ||
        (a.zone.value !== 'UNKNOWN' && Boolean(a.zone.value?.interceptsDashes))
    )
    .map(a => a.key);
  const atkChannelInterruptKeys = atkAbilities
    .filter(a => a.channeling.interruptsEnemyChannel.value === true)
    .map(a => a.key);
  const atkSilenceKeys = atkAbilities
    .filter(a => a.crowdControlApplied.states.value !== 'UNKNOWN' && a.crowdControlApplied.states.value.includes('SILENCE'))
    .map(a => a.key);

  const stoppableDashKeys = defAbilities
    .filter(
      a =>
        a.mobility.interruptibleByAntiDash.value === true &&
        !isProtectedFromDirectStop(a.ccProtection.kind.value)
    )
    .map(a => a.key);
  const blinkKeys = defAbilities
    .filter(
      a =>
        a.mobility.kinds.value !== 'UNKNOWN' &&
        a.mobility.kinds.value.includes('BLINK') &&
        !a.mobility.kinds.value.includes('DASH')
    )
    .map(a => a.key);
  const unstoppableChargeKeys = defAbilities
    .filter(
      a =>
        a.mobility.kinds.value !== 'UNKNOWN' &&
        a.mobility.kinds.value.includes('UNSTOPPABLE_CHARGE')
    )
    .map(a => a.key);
  const unstoppableCastKeys = defAbilities
    .filter(a => a.ccProtection.kind.value === 'UNSTOPPABLE_DURING_CAST')
    .map(a => a.key);
  const sustainedKeys = defAbilities
    .filter(a => a.ccProtection.kind.value === 'TOTAL_IMMUNITY')
    .map(a => a.key);
  const parryKeys = defAbilities.filter(a => a.ccProtection.kind.value === 'SPELL_PARRY').map(a => a.key);
  const spellShieldKeys = defAbilities
    .filter(
      a =>
        a.ccProtection.kind.value === 'SPELL_SHIELD' ||
        a.ccProtection.kind.notes?.some(n => n.includes('SPELL_SHIELD'))
    )
    .map(a => a.key);
  const allySpellShieldKeys = defAbilities
    .filter(a => a.ccProtection.kind.value === 'SPELL_SHIELD' && a.ccProtection.protectsAllies.value === true)
    .map(a => a.key);
  const selfOnlySpellShieldKeys = defAbilities
    .filter(a => a.ccProtection.kind.value === 'SPELL_SHIELD' && a.ccProtection.protectsAllies.value !== true)
    .map(a => a.key);
  const passiveAbsorptionKeys = defAbilities
    .filter(a => a.ccProtection.kind.value === 'PASSIVE_ABSORPTION')
    .map(a => a.key);
  const invulnerabilityKeys = defAbilities
    .filter(
      a =>
        a.ccProtection.kind.value === 'INVULNERABILITY' ||
        a.ccProtection.kind.notes?.some(n => n.includes('INVULNERABILITY'))
    )
    .map(a => a.key);
  const untargetabilityKeys = defAbilities
    .filter(
      a =>
        a.ccProtection.kind.value === 'UNTARGETABILITY' ||
        a.ccProtection.kind.notes?.some(n => n.includes('UNTARGETABILITY'))
    )
    .map(a => a.key);
  const cleanseKeys = defAbilities.filter(a => a.ccProtection.kind.value === 'CLEANSE').map(a => a.key);
  const deathPreventionKeys = defAbilities
    .filter(
      a =>
        a.ccProtection.kind.value === 'DEATH_PREVENTION' ||
        (a.specialMechanics.delaysDeath.value !== null && a.specialMechanics.delaysDeath.value !== 'UNKNOWN')
    )
    .map(a => a.key);

  const interruptibleChannelKeys = defAbilities
    .filter(
      a =>
        a.channeling.isChanneled.value === true &&
        a.channeling.canBeInterrupted.value === true &&
        !isProtectedFromDirectStop(a.ccProtection.kind.value)
    )
    .map(a => a.key);

  const interceptedDashKeys = atkAntiDashKeys.length > 0 ? stoppableDashKeys : [];
  const immuneDashOrChargeKeys = unstoppableChargeKeys;
  const nonInterceptedBlinkKeys = blinkKeys;
  const interruptedChannelKeys = atkChannelInterruptKeys.length > 0 ? interruptibleChannelKeys : [];
  const silenceOnlyChannelRiskKeys = atkSilenceKeys.length > 0 ? interruptibleChannelKeys : [];

  const unknownOrConflictingFields: string[] = [];
  for (const ab of [...defAbilities, ...atkAbilities]) {
    const checks: Array<[string, SourcedField<unknown>]> = [
      [`${ab.key}.mobility.kinds`, ab.mobility.kinds],
      [`${ab.key}.ccProtection.kind`, ab.ccProtection.kind],
      [`${ab.key}.crowdControlApplied.states`, ab.crowdControlApplied.states],
      [`${ab.key}.channeling.isChanneled`, ab.channeling.isChanneled],
    ];
    for (const [label, field] of checks) {
      if (field.status === 'UNKNOWN' || field.status === 'CONFLICTING') {
        unknownOrConflictingFields.push(`${label}:${field.status}`);
      }
    }
  }

  return {
    defenderId: defender.championId,
    attackerId: attacker.championId,
    hasSustainedCCImmunity: defender.abilityMobilitySummary.hasSustainedCCImmunity.value === true,
    sustainedCCImmunityKeys: sustainedKeys,
    unstoppableCastKeys,
    unstoppableChargeKeys,
    parryKeys,
    spellShieldKeys,
    allySpellShieldKeys,
    selfOnlySpellShieldKeys,
    passiveAbsorptionKeys,
    invulnerabilityKeys,
    untargetabilityKeys,
    cleanseKeys,
    deathPreventionKeys,
    stoppableDashKeys,
    blinkKeys,
    interruptibleChannelKeys,
    attackerAntiDashKeys: atkAntiDashKeys,
    attackerChannelInterruptKeys: atkChannelInterruptKeys,
    attackerSilenceKeys: atkSilenceKeys,
    interceptedDashKeys,
    immuneDashOrChargeKeys,
    nonInterceptedBlinkKeys,
    interruptedChannelKeys,
    silenceOnlyChannelRiskKeys,
    unknownOrConflictingFields,
  };
}
