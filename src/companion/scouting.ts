/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Scouting de rivales: convierte historial reciente + maestría en etiquetas fáciles de leer y en consejos CONCRETOS
 * sobre cómo jugar contra cada uno. Función pura; solo usa datos que Riot devuelve (nada inventado).
 */
import type { Role } from '../types';
import type { RiotMasteryEntry, RiotMatchLogEntry } from '../teamPrep/types';

export type ScoutTag = 'OTP' | 'AUTOFILL' | 'ON_FIRE' | 'TILTED' | 'DEATHPRONE' | 'AGGRESSIVE' | 'NEW_PICK' | 'COMFORT_PICK' | 'PICK_WEAK' | 'LOW_SAMPLE';

export interface ScoutInput {
  /** Rol que el rival jugará (selectedPosition del cliente); null si no se sabe. */
  role: Role | null;
  /** Campeón que el rival tiene en esta partida (ID de Draftmaster). */
  championId: string | null;
  matches: Pick<RiotMatchLogEntry, 'championId' | 'role' | 'win' | 'kills' | 'deaths' | 'assists' | 'durationSec' | 'endMs'>[];
  masteries: Pick<RiotMasteryEntry, 'championId' | 'masteryLevel' | 'masteryPoints'>[];
  /** Nombre visible de un campeón por id (si falta se usa el id). */
  nameOf?: (championId: string) => string;
}

/** `text` es el respaldo en español; la interfaz traduce según `tag` + `params` (claves overlay.scout.adv.*). */
export interface ScoutAdvice { tag: ScoutTag; text: string; params: Record<string, string | number> }

export interface ScoutReport {
  games: number;
  winRate: number | null;
  last5: { wins: number; losses: number };
  champGames: number;
  champWinRate: number | null;
  champMastery: { level: number; points: number } | null;
  mainRole: Role | null;
  roleShare: number | null;
  topChampion: { championId: string; share: number } | null;
  avgDeaths: number | null;
  killsAssistsPerMin: number | null;
  tags: ScoutTag[];
  /** Consejos accionables: cada uno cita el dato que lo justifica. */
  advice: ScoutAdvice[];
}

const MIN_GAMES = 8;
const pct = (x: number) => `${Math.round(x * 100)}%`;

export function buildScoutReport(input: ScoutInput): ScoutReport {
  const ms = [...input.matches].sort((a, b) => b.endMs - a.endMs);
  const games = ms.length;
  const wins = ms.filter((m) => m.win).length;
  const last5 = ms.slice(0, 5);
  const last5Wins = last5.filter((m) => m.win).length;

  const champMs = input.championId ? ms.filter((m) => m.championId === input.championId) : [];
  const champWins = champMs.filter((m) => m.win).length;
  const mastery = input.championId ? input.masteries.find((m) => m.championId === input.championId) : undefined;

  const champCount = new Map<string, number>();
  for (const m of ms) champCount.set(m.championId, (champCount.get(m.championId) ?? 0) + 1);
  const top = [...champCount.entries()].sort((a, b) => b[1] - a[1])[0];
  const topChampion = top && games > 0 ? { championId: top[0], share: top[1] / games } : null;

  const roleCount = new Map<Role, number>();
  for (const m of ms) if (m.role) roleCount.set(m.role, (roleCount.get(m.role) ?? 0) + 1);
  const topRole = [...roleCount.entries()].sort((a, b) => b[1] - a[1])[0];
  const withRole = [...roleCount.values()].reduce((s, n) => s + n, 0);
  const mainRole = topRole?.[0] ?? null;
  const roleShare = topRole && withRole > 0 ? topRole[1] / withRole : null;
  const roleGamesHere = input.role ? (roleCount.get(input.role) ?? 0) : 0;

  const totalDeaths = ms.reduce((s, m) => s + m.deaths, 0);
  const totalMin = ms.reduce((s, m) => s + m.durationSec / 60, 0);
  const avgDeaths = games ? totalDeaths / games : null;
  const kapm = totalMin > 0 ? ms.reduce((s, m) => s + m.kills + m.assists, 0) / totalMin : null;

  const tags: ScoutTag[] = [];
  const advice: ScoutAdvice[] = [];
  const nm = (id: string) => input.nameOf?.(id) || id;
  const add = (tag: ScoutTag, params: Record<string, string | number>, text: string) => { tags.push(tag); advice.push({ tag, text, params }); };

  if (games < MIN_GAMES) {
    add('LOW_SAMPLE', { n: games }, `Solo ${games} partidas recientes: tomá estas lecturas con cautela.`);
  } else {
    if (topChampion && topChampion.share >= 0.5 && games >= 10) {
      add('OTP', { champ: nm(topChampion.championId), pct: Math.round(topChampion.share * 100), n: games }, `OTP de ${nm(topChampion.championId)} (${pct(topChampion.share)} de sus ${games} partidas): conocé su kit y sus ventanas; si el rival ya lo tiene, jugá alrededor de sus cooldowns.`);
    }
    if (input.role && withRole >= MIN_GAMES && roleGamesHere / withRole < 0.15) {
      add('AUTOFILL', { role: input.role, here: roleGamesHere, total: withRole, main: mainRole ?? '' }, `Posible autofill en ${input.role}: solo ${roleGamesHere} de ${withRole} partidas ahí${mainRole ? ` (su rol habitual es ${mainRole})` : ''}. Presioná temprano antes de que se adapte.`);
    }
    if (last5.length === 5 && last5Wins >= 4) add('ON_FIRE', { w: last5Wins }, `Racha: ${last5Wins}/5 victorias recientes. No le regales ventaja temprana.`);
    if (last5.length === 5 && last5Wins <= 1) add('TILTED', { w: last5Wins }, `Racha negativa: ${last5Wins}/5 recientes. Puede jugar más arriesgado o más pasivo.`);
    if (avgDeaths !== null && avgDeaths >= 7) add('DEATHPRONE', { d: avgDeaths.toFixed(1) }, `Muere mucho (${avgDeaths.toFixed(1)} muertes por partida): castigá sus sobreextensiones y jugá para el pick.`);
    if (kapm !== null && kapm >= 0.75 && (avgDeaths ?? 0) >= 5.5) add('AGGRESSIVE', { k: kapm.toFixed(2), d: (avgDeaths ?? 0).toFixed(1) }, `Estilo agresivo (${kapm.toFixed(2)} participaciones/min con ${(avgDeaths ?? 0).toFixed(1)} muertes): busca peleas; el counter-engage funciona mejor que el espacio.`);
  }

  if (input.championId) {
    const lvl = mastery?.masteryLevel ?? 0;
    const pts = mastery?.masteryPoints ?? 0;
    const champ = nm(input.championId);
    if (champMs.length <= 1 && lvl < 4 && pts < 20_000) {
      add('NEW_PICK', { champ, g: champMs.length, m: lvl ? `M${lvl}` : '' }, `${champ} es nuevo para él (${champMs.length} partidas recientes, ${lvl ? `M${lvl}` : 'sin maestría'}): espera errores de ejecución; forzá intercambios.`);
    } else if ((lvl >= 6 && pts >= 100_000) || champMs.length >= 6) {
      const detail = `${lvl ? `M${lvl}, ${Math.round(pts / 1000)}k pts` : ''}${champMs.length ? `${lvl ? ', ' : ''}${champMs.length} partidas recientes` : ''}`;
      add('COMFORT_PICK', { champ, detail }, `Domina ${champ} (${detail}): no esperes errores básicos.`);
    }
    if (champMs.length >= 4 && champWins / champMs.length <= 0.35) {
      add('PICK_WEAK', { champ, w: champWins, g: champMs.length }, `Rinde mal con ${champ} últimamente (${champWins}/${champMs.length} victorias): es una debilidad para explotar.`);
    }
  }

  return {
    games,
    winRate: games ? wins / games : null,
    last5: { wins: last5Wins, losses: last5.length - last5Wins },
    champGames: champMs.length,
    champWinRate: champMs.length ? champWins / champMs.length : null,
    champMastery: mastery ? { level: mastery.masteryLevel, points: mastery.masteryPoints } : null,
    mainRole, roleShare, topChampion, avgDeaths, killsAssistsPerMin: kapm, tags, advice,
  };
}
