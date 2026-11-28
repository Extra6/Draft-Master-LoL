/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Modelo de presentación del Decision Center en tres niveles:
 *   1. Vista táctica (lectura de ~5 s): recomendación, motivo, 1-2 alternativas, riesgo principal, respuesta rival más peligrosa.
 *   2. Detalle estratégico (expandible).
 *   3. Evidencia técnica (expandible).
 * Es una proyección pura de DecisionReport: no recalcula ni inventa información del motor.
 */

import type { CandidateOutcome, DecisionReport } from './types';

export interface TacticalAlternative {
  championId: string;
  championName: string;
  role?: string;
  displacedRole?: string;
  flexSwapNote?: string;
  motive: string;
}

export interface TacticalView {
  action: 'PICK' | 'BAN';
  championId: string;
  championName: string;
  role?: string;
  /** Estatus del rol (solo picks) cuando no es establecido: se muestra para no sobrevender un flex. */
  roleNote?: string;
  /** SUPERIOR claro / EQUIVALENTE (sin diferencia medible) / ALTERNATIVA (ventaja leve). */
  verdict: 'CLARA' | 'LEVE' | 'SIN_DIFERENCIA';
  reasons: string[];
  alternatives: TacticalAlternative[];
  /** Si varias opciones son indistinguibles para el motor, lo dice de forma explícita. */
  equivalenceNote?: string;
  risk: string;
  rivalThreat?: string;
  /** Solo bans. */
  banNote?: string;
  /** Ventaja sobre la segunda opción, solo si es informativa (supera el margen de equivalencia). */
  informativeGap?: number;
  /** Separación explícita entre preparación del jugador / scouting rival (Team Prep) y capacidad estructural del draft. */
  teamPrepNote?: string;
  /** Cobertura flex multi-rol del equipo propio (jugadores, comodidad y maestría por rol abierto). */
  teamFlexSummary?: string;
  flexCoverage?: CandidateOutcome['teamFlex'];
  flexSwapNote?: string;
  optionsLostIfSkipped?: string[];
  rivalArchetypeProjection?: string[];
  exposedAllies?: string[];
  confidence: { label: string; value: number; why: string };
  detail: { title: string; lines: string[] }[];
  evidence: { title: string; lines: string[] }[];
}

const EQ_PICK = 1.25;
const EQ_BAN = 0.5;
const GENERIC_RISK = /^Sin riesgo estructural destacable/;
const NOISE_WC = /→/; // "Condición: Indeterminada → Secundaria" es un cambio interno de estado, no un motivo táctico

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9áéíóúñ]/g, '');
function uniq(list: string[], max: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of list) {
    const t = (l || '').trim();
    if (!t) continue;
    const k = norm(t).slice(0, 48);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t.replace(/\.+$/, ''));
    if (out.length >= max) break;
  }
  return out;
}
const eps = (o: CandidateOutcome, filledCount = 0) =>
  o.action.kind === 'BAN' ? EQ_BAN : Math.max(0.8, EQ_PICK - filledCount * 0.1);
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

const STANDING: Record<string, string> = {
  FLEX_VIABLE: 'flex viable',
  SITUACIONAL: 'rol situacional',
  EXPERIMENTAL: 'rol experimental',
  INCOMPATIBLE: 'rol incompatible',
};

function strongWinConditions(best: CandidateOutcome): string[] {
  return best.marginal.winConditionShifts
    .filter(s => /→ (Viable|Viable con requisitos)$/.test(s))
    .map(s => `Habilita condición de victoria — ${s.replace(/: .*→.*/, '')}`);
}

function buildReasons(best: CandidateOutcome): string[] {
  const out: string[] = [];
  const e = best.explanation;
  if (best.action.kind === 'PICK') {
    out.push(...best.marginal.resolvedNeeds.map(n => `Cubre ${n}`));
    out.push(...e.pros.filter(p => /^Línea favorable/.test(p)));
    out.push(...strongWinConditions(best));
    out.push(...e.pros.filter(p => /^Mantiene flex real/.test(p)));
    out.push(...e.pros.filter(p => !NOISE_WC.test(p) && !/mecánica situacional/.test(p) && !/^Cubre|^Línea favorable|^Mantiene flex/.test(p)));
    if (best.marginal.deltaComp >= 1 && !out.some(r => /composición/i.test(r))) out.push(`Mejora la composición (+${f1(best.marginal.deltaComp)})`);
  } else {
    out.push(...e.pros);
  }
  return uniq(out, 3);
}

function buildRisk(report: DecisionReport, best: CandidateOutcome): string {
  const bits: string[] = [];
  const needs = best.marginal.remainingNeeds;
  if (best.action.kind === 'PICK' && needs.length) bits.push(`Queda sin cubrir: ${needs.join(', ')}`);
  if (best.marginal.createdNeeds.length) bits.push(`Abre necesidad de ${best.marginal.createdNeeds.join(' y ')}`);
  if (best.explanation.risk && !GENERIC_RISK.test(best.explanation.risk)) {
    // el riesgo del motor suele repetir "si el rival responde X..." (se muestra aparte como respuesta rival)
    const parts = best.explanation.risk
      .replace(/\.$/, '')
      .split(/;\s*/)
      .filter(p => !/^(si el rival responde|la mejor respuesta rival)/i.test(p));
    bits.push(...parts.map(p => p.charAt(0).toUpperCase() + p.slice(1)));
  }
  if (best.lossRiskIfWaiting >= 0.25 && best.action.kind === 'PICK') bits.push(`Si lo reservás, ${Math.round(best.lossRiskIfWaiting * 100)}% de que el rival lo tome (modelo)`);
  if (report.confidence.label === 'BAJA') bits.push('Confianza baja: la información del tablero no permite una lectura firme');
  const u = uniq(bits, 2);
  return u.length ? u.join('. ') : 'Sin riesgo estructural medible en el alcance buscado';
}

function buildAlternatives(report: DecisionReport, best: CandidateOutcome, filledCount: number) {
  const pool = (report.alternatives.length ? report.alternatives : report.all.filter(o => o !== best && !o.prunedEarly)).filter(
    o => o.action.championId.toLowerCase() !== best.action.championId.toLowerCase()
  );
  const e = eps(best, filledCount);
  const rankOf = (o: CandidateOutcome) => o.effectiveValue ?? o.searchValue;
  const equivalents = pool.filter(
    o => Math.abs(rankOf(best) - rankOf(o)) < e || (best.classification === 'EQUIVALENTE' && o.classification === 'EQUIVALENTE')
  );
  const seen = new Set<string>([best.action.championId.toLowerCase()]);
  const picks: CandidateOutcome[] = [];
  // 1) prefiere alternativas estratégicamente distintas (otro rol) a clones del mismo rol/valor
  const roleSeen = new Set<string>([best.action.role || '']);
  for (const o of pool) {
    const k = o.action.championId.toLowerCase();
    if (seen.has(k)) continue;
    const r = o.action.role || '';
    if (best.action.kind === 'PICK' && roleSeen.has(r) && picks.length < 2 && pool.some(x => !roleSeen.has(x.action.role || '') && !seen.has(x.action.championId.toLowerCase()))) continue;
    picks.push(o);
    seen.add(k);
    roleSeen.add(r);
    if (picks.length >= 2) break;
  }
  const alts: TacticalAlternative[] = picks.map(o => ({
    championId: o.action.championId,
    championName: o.championName,
    role: o.action.kind === 'PICK' ? o.action.role : undefined,
    displacedRole: o.action.kind === 'PICK' ? o.action.displacedRole : undefined,
    flexSwapNote: o.flexSwapNote,
    motive: (o.explanation.whenToChoose || '').replace(/\.$/, ''),
  }));
  let equivalenceNote: string | undefined;
  if (equivalents.length >= 2 || (best.classification === 'EQUIVALENTE' && equivalents.length >= 1)) {
    const names = [best, ...equivalents].slice(0, 6).map(o => (o.action.kind === 'PICK' && o.action.role ? `${o.championName} (${o.action.role})` : o.championName));
    const spread = Math.max(...[best, ...equivalents].map(rankOf)) - Math.min(...[best, ...equivalents].map(rankOf));
    const gapText = spread < e
      ? `la diferencia de valor es ${f1(spread)} (< ${e})`
      : 'la evidencia disponible no muestra diferencia causal en amenaza ni sinergia';
    equivalenceNote = `El motor no distingue entre ${names.join(', ')}: ${gapText}. No se debe leer como ventaja; decidí por criterios fuera del motor (pool, comodidad, plan de comunicación).`;
  }
  return { alts, equivalenceNote };
}

function buildRivalThreat(best: CandidateOutcome): string | undefined {
  const worst = best.rivalResponses.find(r => r.kind === 'MEJOR_RESPUESTA_PLAUSIBLE');
  if (!worst) return undefined;
  const drop = best.immediateValue - worst.valueForUs;
  if (best.action.kind === 'BAN' && drop < 0.5) return undefined;
  if (best.action.kind === 'PICK' && drop < 1) return undefined;
  return `Si el rival responde ${worst.championName}: ${worst.rationale.replace(/\s*\(coincide:.*\)\s*$/, '').replace(/\.$/, '')} (valor ${f1(worst.valueForUs)}, ${drop >= 0 ? '−' : '+'}${f1(Math.abs(drop))} vs. hoy)`;
}

export function buildTacticalView(report: DecisionReport): TacticalView | null {
  const best = report.best;
  if (!best) return null;
  const isBan = best.action.kind === 'BAN';
  const second = report.all.find(o => o !== best && !o.prunedEarly);
  const gap = second ? (best.effectiveValue ?? best.searchValue) - (second.effectiveValue ?? second.searchValue) : null;
  const verdict: TacticalView['verdict'] =
    isBan && best.banKind === 'PRIORIDAD_COMPETITIVA'
      ? 'LEVE'
      : isBan && best.banKind === 'PREVENTIVA_INCIERTA'
      ? (best.classification === 'EQUIVALENTE' || report.differencesNotSignificant ? 'SIN_DIFERENCIA' : 'LEVE')
      : best.classification === 'SUPERIOR'
      ? 'CLARA'
      : best.classification === 'EQUIVALENTE' || report.differencesNotSignificant
      ? 'SIN_DIFERENCIA'
      : 'LEVE';

  let reasons = buildReasons(best);
  let banNote: string | undefined;
  if (isBan) {
    if (best.banKind === 'PRIORIDAD_COMPETITIVA' && best.proData) {
      const d = best.proData;
      banNote = 'Ban de prioridad competitiva, respaldado por datos profesionales: no es una amenaza específica de este draft.';
      reasons = [
        `Presente en ${Math.round(d.presence * 100)}% de las partidas pro (pick ${Math.round(d.pickRate * 100)}%, ban ${Math.round(d.banRate * 100)}%)`,
        ...(d.earlyBanShare !== null && d.earlyBanShare >= 0.4 ? [`${Math.round(d.earlyBanShare * 100)}% de sus bans ocurren en la primera fase`] : []),
      ];
    } else if (best.banKind === 'PREVENTIVA_INCIERTA') {
      banNote = 'Ban preventivo de impacto incierto: no remueve una amenaza ni una sinergia concreta en el estado actual.';
      reasons = [];
      const mech = best.explanation.pros.find(x => /protege|amenaza|sinergia|anula|habilita/i.test(x) && !/^Brecha/.test(x));
      if (mech) banNote += ` Posibilidad mecánica señalada (${mech.replace(/\.+$/, '')}): no prueba que el rival pueda ejecutarla ni que sea su prioridad.`;
      if (best.structuralPriority !== undefined) reasons.push('Prioridad estructural (versatilidad y prioridad de línea), sin datos competitivos suficientes del campeón');
    } else {
      banNote = 'Ban con efecto concreto medido en el estado actual.';
      const m = best.marginal;
      if (!reasons.length && m.denialValue && m.denialValue >= 0.2) reasons = [`Reduce el potencial rival en ${f1(m.denialValue)} pts`];
    }
    if (best.marginal.similarAlternatives?.length) reasons.push(`El rival conserva ${best.marginal.similarAlternatives.slice(0, 3).join(', ')}`);
    if ((best.marginal.selfLoss || 0) >= 0.3) reasons.push(`Costo propio: pierde una opción (−${f1(best.marginal.selfLoss || 0)})`);
    reasons = uniq(reasons, 3);
  } else if (!reasons.length) {
    reasons = [verdict === 'SIN_DIFERENCIA' ? 'Sin razón estratégica concreta: el motor solo ve una estructura general equivalente' : best.explanation.main.replace(/^Sin ventaja significativa sobre otras opciones\.\s*/, '').replace(/\.$/, '')];
  }

  const filledCount = report.state.sides[report.perspective]?.picks?.length || 0;
  const alt = buildAlternatives(report, best, filledCount);
  const alts = alt.alts;
  const equivalenceNote = isBan && best.banKind === 'PRIORIDAD_COMPETITIVA' ? undefined : alt.equivalenceNote;
  const rivalThreat = buildRivalThreat(best);
  const risk = buildRisk(report, best);
  const informativeGap = gap !== null && gap >= eps(best, filledCount) ? gap : undefined;

  const detail: TacticalView['detail'] = [];
  const ev = best.explanation.evidence;
  const pick = (re: RegExp) => ev.filter(e => re.test(e));
  const matchup = pick(/^Línea |^Dependencia jungla/);
  if (matchup.length) detail.push({ title: 'Matchup y líneas', lines: matchup });
  const comp = [...pick(/^Composición |^Sinergia estratégica|^Conflicto estratégico|^Curva temporal/), ...best.marginal.winConditionShifts.map(s => `Condición de victoria: ${s}`)];
  if (comp.length) detail.push({ title: 'Composición y condiciones de victoria', lines: uniq(comp, 8) });
  const c = report.consequences;
  if (c) {
    const rivals = c.plausibleRivalResponses.slice(0, 3).map(l => `${l.championName} (p≈${Math.round(l.probability * 100)}%, valor ${f1(l.valueForUs)}): ${l.rationale.replace(/\s*\(coincide:.*\)\s*$/, '')}`);
    if (c.rivalBranches?.length) rivals.push(...c.rivalBranches.map(b => `Rama flex ${b.championName}: ${b.candidateRoles.map(r => `${r.role} (${r.impact})`).join(' · ')}. ${b.certaintyNote}`));
    if (c.rivalArchetypeProjection?.length) rivals.push(...c.rivalArchetypeProjection);
    if (rivals.length) detail.push({ title: 'Respuestas rivales', lines: rivals });
    const timing = [c.waitingRisk, best.turnOrder?.reason, c.deferrableWindow, ...(best.turnOrder?.optionsLostIfSkipped || [])].filter(Boolean) as string[];
    if (timing.length) detail.push({ title: 'Costo de reservar / orden de turnos', lines: uniq(timing, 4) });
    const future: string[] = [];
    if (c.picksAtRisk.length) future.push(`Podrían perderse: ${c.picksAtRisk.map(p => `${p.championName} (${Math.round(p.probability * 100)}%)`).join(', ')}`);
    if (c.openNeedsAfter.length) future.push(`Necesidades abiertas: ${c.openNeedsAfter.join(', ')}`);
    if (c.exposedAllies?.length) future.push(...c.exposedAllies);
    if (future.length) detail.push({ title: 'Qué queda abierto', lines: future });
    if (c.hiddenInfoScenarios.length) detail.push({ title: 'Supuestos e información oculta', lines: c.hiddenInfoScenarios });
  }
  detail.push({ title: 'Confianza', lines: [`${report.confidence.label} (${report.confidence.value}/100)`, ...report.confidence.reasons.slice(0, 4)] });

  const evidence: TacticalView['evidence'] = [];
  const mech = pick(/[Mm]ecánic/);
  if (mech.length) evidence.push({ title: 'Interacciones mecánicas y ejecución', lines: mech });
  const rest = ev.filter(e => !matchup.includes(e) && !comp.includes(e) && !mech.includes(e));
  if (rest.length) evidence.push({ title: 'Trazabilidad del motor', lines: rest });
  const prepShiftLine =
    best.effectiveValue !== undefined &&
    best.structuralSearchValue !== undefined &&
    Math.abs(best.effectiveValue - best.structuralSearchValue) >= 0.01
      ? [
          `Ajuste Team Prep: estructural ${f1(best.structuralSearchValue)} → efectivo ${f1(best.effectiveValue)} (${
            best.effectiveValue >= best.structuralSearchValue ? '+' : ''
          }${f1(best.effectiveValue - best.structuralSearchValue)})`,
        ]
      : [];
  evidence.push({
    title: 'Valores y búsqueda',
    lines: [
      `Robusto ${f1(best.searchValue)} · esperado ${f1(best.expectedValue)} · inmediato ${f1(best.immediateValue)}`,
      ...prepShiftLine,
      ...(isBan ? [] : [`Línea ${best.laneValue} · composición ${best.compositionValue} · global ${best.overallValue}`]),
      `Estado actual: línea ${report.currentValue.lane} · composición ${report.currentValue.composition} · global ${report.currentValue.overall}`,
      `${report.coverage.summary} Cobertura ${report.coverage.coveragePct}% · ${report.coverage.elapsedMs} ms · local, sin red.`,
    ],
  });
  if (best.proData) {
    const d = best.proData;
    evidence.push({
      title: 'Evidencia competitiva real (profesional)',
      lines: [
        `${best.championName}: n=${d.n} partidas · presencia ${Math.round(d.presence * 100)}% · pick ${Math.round(d.pickRate * 100)}% · ban ${Math.round(d.banRate * 100)}% · winrate ${(d.winRate * 100).toFixed(1)}% (contraído hacia 50%)`,
        `Fuente: ${d.source}. Es juego profesional de todas las ligas: no equivale a solo queue ni al rival concreto, y no entra al valor del motor salvo como orden/prior.`,
      ],
    });
  }
  if (report.state.unknownInformation.length || report.state.knownInformation.length) {
    evidence.push({
      title: 'Información conocida / desconocida',
      lines: [...report.state.knownInformation.map(k => `✓ ${k}`), ...report.state.unknownInformation.map(k => `? ${k}`)],
    });
  }

  let teamPrepNote: string | undefined;
  const effSuffix =
    best.effectiveValue !== undefined &&
    best.structuralSearchValue !== undefined &&
    Math.abs(best.effectiveValue - best.structuralSearchValue) >= 0.01
      ? ` → Efectivo ${f1(best.effectiveValue)}`
      : '';
  if (best.playerPrep) {
    const bandEs: Record<string, string> = {
      FREQUENT: 'Uso frecuente',
      OCCASIONAL: 'Uso ocasional',
      INSUFFICIENT: 'Experiencia insuficiente',
      NO_DATA: 'Sin datos del jugador',
    };
    teamPrepNote = `Estructural ${f1(best.searchValue)}${effSuffix} · Preparación (${bandEs[best.playerPrep.band] || best.playerPrep.band}): ${best.playerPrep.reason}${best.playerPrep.mastery ? ` · ${best.playerPrep.mastery.note}` : ''}`;
  } else if (best.rivalScoutingNote) {
    teamPrepNote = `Estructural ${f1(best.searchValue)}${effSuffix} · Scouting rival: ${best.rivalScoutingNote}`;
  }

  const teamFlexSummary = best.teamFlex ? best.teamFlex.summary : undefined;

  return {
    action: best.action.kind,
    championId: best.action.championId,
    championName: best.championName,
    role: isBan ? undefined : best.action.role,
    roleNote: !isBan && best.roleStanding && STANDING[best.roleStanding] ? STANDING[best.roleStanding] : undefined,
    verdict,
    reasons,
    alternatives: alts,
    equivalenceNote,
    risk,
    rivalThreat,
    banNote,
    informativeGap,
    teamPrepNote,
    teamFlexSummary,
    flexCoverage: best.teamFlex,
    flexSwapNote: best.flexSwapNote,
    optionsLostIfSkipped: best.turnOrder?.optionsLostIfSkipped,
    rivalArchetypeProjection: report.consequences?.rivalArchetypeProjection,
    exposedAllies: report.consequences?.exposedAllies,
    confidence: { label: report.confidence.label, value: report.confidence.value, why: report.confidence.reasons[0] || '' },
    detail,
    evidence,
  };
}
