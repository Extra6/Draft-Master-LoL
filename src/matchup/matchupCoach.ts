/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Matchup Coach: explica una línea (tú vs tu rival directo) con
 *  - DATOS reales (cruce Diamante 4+ medido),
 *  - lectura de perfiles de línea (trades, all-in, oleadas, ventanas de poder por fase),
 *  - mecánicas del kit que ya verificó el motor de líneas.
 * Cada bloque indica su procedencia (dato / lectura / mecánica). Función pura.
 */
import type { Role } from '../types';
import { calculateLaneValue } from '../utils/laneValueEngine';
import { getContextualLaneProfile } from '../utils/contextualLaneProfile';
import type { LaneRating, ChampionLaneProfile } from '../utils/championLaneProfiles';
import { ladderMatchup } from '../utils/ladderMeta';

export type Provenance = 'DATA' | 'READING' | 'MECHANIC';
export interface CoachLine { text: string; provenance: Provenance }

export interface PowerWindow { phase: 'EARLY' | 'MID' | 'LATE'; you: LaneRating; enemy: LaneRating; edge: 'YOU' | 'ENEMY' | 'EVEN' }

export interface MatchupCoachReport {
  role: Role;
  you: string;
  enemy: string;
  verdict: string;
  laneValue: number;
  ladder: { games: number; winRate: number } | null;
  windows: PowerWindow[];
  trades: CoachLine;
  allIn: CoachLine;
  waves: CoachLine;
  tempo: CoachLine;
  intervention: CoachLine[];
  mechanics: CoachLine[];
  risks: CoachLine[];
}

const R: Record<LaneRating, number> = { NONE: 0, LOW: 1, MEDIUM: 2, HIGH: 3, VERY_HIGH: 4 };
const cmp = (a: LaneRating, b: LaneRating): 'YOU' | 'ENEMY' | 'EVEN' => (R[a] > R[b] ? 'YOU' : R[a] < R[b] ? 'ENEMY' : 'EVEN');
const LABEL: Record<LaneRating, string> = { NONE: 'nulo', LOW: 'bajo', MEDIUM: 'medio', HIGH: 'alto', VERY_HIGH: 'muy alto' };
const PHASE_ES = { EARLY: 'niveles 1-5', MID: 'niveles 6-11 (primeros ítems)', LATE: 'fase tardía' } as const;

export function buildMatchupCoach(role: Role, you: string, enemy: string, bot?: { allyPartner?: string; enemyPartner?: string }): MatchupCoachReport {
  const lane = calculateLaneValue({
    ally: { championId: you, role },
    opponent: { championId: enemy, role },
    ...(role === 'ADC' ? { allySupport: bot?.allyPartner ? { championId: bot.allyPartner, role: 'SUPPORT' as Role } : undefined, opponentSupport: bot?.enemyPartner ? { championId: bot.enemyPartner, role: 'SUPPORT' as Role } : undefined } : {}),
    ...(role === 'SUPPORT' ? { allyAdc: bot?.allyPartner ? { championId: bot.allyPartner, role: 'ADC' as Role } : undefined, opponentAdc: bot?.enemyPartner ? { championId: bot.enemyPartner, role: 'ADC' as Role } : undefined } : {}),
  });
  const a: ChampionLaneProfile = getContextualLaneProfile(you, role, 'EARLY');
  const b: ChampionLaneProfile = getContextualLaneProfile(enemy, role, 'EARLY');
  const am = getContextualLaneProfile(you, role, 'MID');
  const bm = getContextualLaneProfile(enemy, role, 'MID');

  const m = ladderMatchup(role, you, enemy);
  const ladder = m && m.games >= 20 ? m : null;

  const windows: PowerWindow[] = [
    { phase: 'EARLY', you: a.earlyPower, enemy: b.earlyPower, edge: cmp(a.earlyPower, b.earlyPower) },
    { phase: 'MID', you: am.midPower, enemy: bm.midPower, edge: cmp(am.midPower, bm.midPower) },
    { phase: 'LATE', you: a.latePower, enemy: b.latePower, edge: cmp(a.latePower, b.latePower) },
  ];

  // Trades cortos: poke + sustain + alcance
  const tradeYou = R[a.poke] + R[a.laneSustain];
  const tradeEnemy = R[b.poke] + R[b.laneSustain];
  const trades: CoachLine = tradeYou === tradeEnemy
    ? { text: `Trades parejos: poke ${LABEL[a.poke]} vs ${LABEL[b.poke]} y sustain ${LABEL[a.laneSustain]} vs ${LABEL[b.laneSustain]}. Gana quien tenga mejor posicionamiento y cooldowns.`, provenance: 'READING' }
    : tradeYou > tradeEnemy
      ? { text: `Ganás los trades cortos: poke ${LABEL[a.poke]} vs ${LABEL[b.poke]} y sustain ${LABEL[a.laneSustain]} vs ${LABEL[b.laneSustain]}. Intercambiá cuando tus habilidades estén disponibles y las suyas no.`, provenance: 'READING' }
      : { text: `Perdés los trades cortos: poke ${LABEL[a.poke]} vs ${LABEL[b.poke]} y sustain ${LABEL[a.laneSustain]} vs ${LABEL[b.laneSustain]}. No aceptes intercambios sin necesidad; farmeá bajo torre y esperá su error.`, provenance: 'READING' };

  const allInYou = R[a.allIn] + R[a.earlyPower];
  const allInEnemy = R[b.allIn] + R[b.earlyPower];
  const allIn: CoachLine = allInYou === allInEnemy
    ? { text: `All-in parejo (${LABEL[a.allIn]} vs ${LABEL[b.allIn]}): solo entrá con ventaja de nivel, de oleada o con ayuda.`, provenance: 'READING' }
    : allInYou > allInEnemy
      ? { text: `Tenés mejor all-in (${LABEL[a.allIn]} vs ${LABEL[b.allIn]}, poder inicial ${LABEL[a.earlyPower]} vs ${LABEL[b.earlyPower]}): buscá el combo completo cuando gastó sus cooldowns de escape.`, provenance: 'READING' }
      : { text: `Su all-in es mejor (${LABEL[b.allIn]} vs ${LABEL[a.allIn]}, poder inicial ${LABEL[b.earlyPower]} vs ${LABEL[a.earlyPower]}): no te quedes a su alcance con la oleada empujada ni sin visión.`, provenance: 'READING' };

  const waveDiff = R[a.waveclear] - R[b.waveclear];
  const waves: CoachLine = waveDiff > 0
    ? { text: `Limpiás mejor la oleada (${LABEL[a.waveclear]} vs ${LABEL[b.waveclear]}): empujá para ganar prioridad y rotar; evitá congelar, es su mejor opción.`, provenance: 'READING' }
    : waveDiff < 0
      ? { text: `Él limpia mejor la oleada (${LABEL[b.waveclear]} vs ${LABEL[a.waveclear]}): congelá cerca de tu torre si podés y no dejes que te empuje sin respuesta.`, provenance: 'READING' }
      : { text: `Limpieza de oleada similar (${LABEL[a.waveclear]}): la oleada se decide por quién gana el primer trade y la prioridad de línea.`, provenance: 'READING' };

  const early = windows[0].edge, mid = windows[1].edge;
  const tempo: CoachLine = early === 'YOU'
    ? { text: `Presioná en ${PHASE_ES.EARLY}: tu poder inicial es mayor (${LABEL[a.earlyPower]} vs ${LABEL[b.earlyPower]})${mid === 'ENEMY' ? `; ojo, en ${PHASE_ES.MID} su poder pasa al tuyo (${LABEL[bm.midPower]} vs ${LABEL[am.midPower]}): convertí la ventaja en torres u objetivos antes` : ''}.`, provenance: 'READING' }
    : early === 'ENEMY'
      ? { text: `Jugá defensivo en ${PHASE_ES.EARLY}: su poder inicial es mayor (${LABEL[b.earlyPower]} vs ${LABEL[a.earlyPower]})${mid === 'YOU' ? `; tu ventana llega en ${PHASE_ES.MID} (${LABEL[am.midPower]} vs ${LABEL[bm.midPower]}): sobreviví y escalá` : ''}.`, provenance: 'READING' }
      : { text: `Poder inicial parejo (${LABEL[a.earlyPower]}): la ventaja la define quién llega primero a nivel 2 y 6 y a la siguiente ventana (${mid === 'YOU' ? 'la tuya' : mid === 'ENEMY' ? 'la suya' : 'pareja'} en ${PHASE_ES.MID}).`, provenance: 'READING' };

  // Intervención de otras líneas: solo afirmaciones atadas a las calificaciones
  const intervention: CoachLine[] = [];
  if (early === 'YOU' && R[a.waveclear] >= R[b.waveclear]) intervention.push({ text: 'Con la oleada empujada y tu ventaja de nivel, un gank de tu jungla puede cerrar un kill o la torre: avisá la prioridad.', provenance: 'READING' });
  if (early === 'ENEMY') intervention.push({ text: 'Pedí ayuda de tu jungla antes del nivel 3-4 o ward de río: perder la línea sin apoyo cede prioridad al rival.', provenance: 'READING' });
  if (R[b.sideLanePressure] >= 3 || R[a.sideLanePressure] >= 3) intervention.push({ text: `${R[a.sideLanePressure] >= R[b.sideLanePressure] ? 'Tu' : 'Su'} presión de línea lateral es alta: preparen visión y teleports para ${R[a.sideLanePressure] >= R[b.sideLanePressure] ? 'aprovecharla' : 'responderla'}.`, provenance: 'READING' });
  if (!intervention.length) intervention.push({ text: 'Sin ventana clara de intervención por perfiles: reaccioná al estado de la oleada y los cooldowns reales.', provenance: 'READING' });

  const mechanics: CoachLine[] = [...(lane.advantages ?? []).slice(0, 3), ...(lane.counterplay ?? []).slice(0, 2)]
    .map((t) => ({ text: t, provenance: 'MECHANIC' as Provenance }));
  const risks: CoachLine[] = (lane.disadvantages ?? []).slice(0, 3).map((t) => ({ text: t, provenance: 'MECHANIC' as Provenance }));

  if (ladder) mechanics.unshift({ text: `Cruce medido en Diamante 4+: ${you} gana ${Math.round(ladder.winRate * 1000) / 10}% contra ${enemy} (${Math.round(ladder.games)} partidas).`, provenance: 'DATA' });

  return { role, you, enemy, verdict: lane.laneVerdict, laneValue: Math.round(lane.laneValue * 10) / 10, ladder, windows, trades, allIn, waves, tempo, intervention, mechanics, risks };
}
