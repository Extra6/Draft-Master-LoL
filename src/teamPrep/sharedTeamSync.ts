/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Empaquetado y aplicación de los datos de un equipo compartido (roster, rivales, series, partidas, calendario)
 * entre el workspace local y el servidor. Funciones puras: la red vive en `useSharedTeamSync`.
 */
import type { CalendarEvent, MatchRecord, RosterPlayer, SeriesPrep, StaffMember, TeamPrepWorkspaceState, TeamProfile, TeamRole } from './types';
import { normalizeTeamProfile } from './storage';

export const sharedLocalId = (sharedId: string) => `shared_${sharedId}`;

export interface SharedPack {
  v: 1;
  team: { name: string; tag: string; region: string; roster: RosterPlayer[]; staff: StaffMember[]; notes: string; memberClaims?: Record<string, string> };
  rivals: TeamProfile[];
  series: SeriesPrep[];
  matches: MatchRecord[];
  calendar: CalendarEvent[];
}

/** Qué parte del workspace local pertenece al equipo compartido (todo lo demás sigue siendo privado). */
function selectOwned(ws: TeamPrepWorkspaceState, localId: string) {
  const series = ws.series.filter((s) => s.ownTeamId === localId);
  const seriesIds = new Set(series.map((s) => s.id));
  const rivalIds = new Set(series.map((s) => s.rivalTeamId));
  const matches = ws.matches.filter((m) => (m.seriesId && seriesIds.has(m.seriesId)) || m.tag === 'Scrim' || m.tag === 'Official');
  const calendar = ws.calendar.filter(
    (e) => (e.seriesPrepId && seriesIds.has(e.seriesPrepId)) || (e.opponentTeamId && rivalIds.has(e.opponentTeamId)) || (!e.seriesPrepId && !e.opponentTeamId)
  );
  return { series, seriesIds, rivalIds, matches, calendar };
}

export function buildSharedPack(ws: TeamPrepWorkspaceState, localId: string): SharedPack | null {
  const team = ws.teams.find((t) => t.id === localId);
  if (!team) return null;
  const sel = selectOwned(ws, localId);
  return {
    v: 1,
    team: { name: team.name, tag: team.tag, region: team.region, roster: team.roster, staff: team.staff, notes: team.notes, memberClaims: team.memberClaims ?? {} },
    rivals: ws.teams.filter((t) => sel.rivalIds.has(t.id)).map((t) => ({ ...t, members: [], invitations: [] })),
    series: sel.series,
    matches: sel.matches,
    calendar: sel.calendar,
  };
}

/** Convierte un equipo local en compartido: su id pasa a ser determinista para que todos los miembros referencien lo mismo. */
export function linkLocalTeamToShared(ws: TeamPrepWorkspaceState, localId: string, sharedId: string, role: TeamRole, revision: number): TeamPrepWorkspaceState {
  const newId = sharedLocalId(sharedId);
  const remap = (id: string | null | undefined) => (id === localId ? newId : id);
  return {
    ...ws,
    activeOwnTeamId: remap(ws.activeOwnTeamId) ?? null,
    teams: ws.teams.map((t) => (t.id === localId ? { ...t, id: newId, sharedTeamId: sharedId, sharedRole: role, sharedRevision: revision } : t)),
    series: ws.series.map((s) => (s.ownTeamId === localId ? { ...s, ownTeamId: newId } : s)),
    calendar: ws.calendar.map((e) => (e.opponentTeamId === localId ? { ...e, opponentTeamId: newId } : e)),
  };
}

/** Reemplaza lo compartido por lo que llegó del servidor (el servidor manda; lo privado no se toca). */
export function applySharedPack(
  ws: TeamPrepWorkspaceState,
  sharedId: string,
  meta: { name: string; tag: string; region: string; revision: number; role: TeamRole },
  rawPack: unknown
): TeamPrepWorkspaceState {
  const localId = sharedLocalId(sharedId);
  const pack = (rawPack && typeof rawPack === 'object' ? rawPack : {}) as Partial<SharedPack>;
  const old = selectOwned(ws, localId);
  const oldMatchIds = new Set(old.matches.map((m) => m.id));
  const oldCalIds = new Set(old.calendar.map((e) => e.id));
  const existing = ws.teams.find((t) => t.id === localId);
  const pt = pack.team;
  const merged = normalizeTeamProfile({
    ...(existing ?? { id: localId, sideType: 'OWN', members: [], invitations: [] }),
    id: localId,
    sideType: 'OWN',
    name: meta.name,
    tag: meta.tag,
    region: meta.region,
    roster: Array.isArray(pt?.roster) ? pt!.roster : existing?.roster ?? [],
    staff: Array.isArray(pt?.staff) ? pt!.staff : existing?.staff ?? [],
    notes: typeof pt?.notes === 'string' ? pt.notes : existing?.notes ?? '',
    memberClaims: pt?.memberClaims && typeof pt.memberClaims === 'object' ? pt.memberClaims : existing?.memberClaims ?? {},
    sharedTeamId: sharedId,
    sharedRevision: meta.revision,
    sharedRole: meta.role,
  }) as TeamProfile;
  const rivals = (Array.isArray(pack.rivals) ? pack.rivals : []).map((r) => normalizeTeamProfile({ ...r, sideType: 'RIVAL' })).filter((r): r is TeamProfile => !!r);
  const rivalIds = new Set(rivals.map((r) => r.id));
  const teams = [...ws.teams.filter((t) => t.id !== localId && !rivalIds.has(t.id)), merged, ...rivals];
  const newSeries = (Array.isArray(pack.series) ? pack.series : []).map((s) => ({ ...s, ownTeamId: localId }));
  const newMatches = Array.isArray(pack.matches) ? pack.matches : [];
  const newCalendar = Array.isArray(pack.calendar) ? pack.calendar : [];
  const keepMatch = (m: MatchRecord) => !oldMatchIds.has(m.id) && !newMatches.some((x) => x.id === m.id);
  const keepCal = (e: CalendarEvent) => !oldCalIds.has(e.id) && !newCalendar.some((x) => x.id === e.id);
  const series = [...ws.series.filter((s) => s.ownTeamId !== localId), ...newSeries];
  return {
    ...ws,
    teams,
    series,
    matches: [...ws.matches.filter(keepMatch), ...newMatches],
    calendar: [...ws.calendar.filter(keepCal), ...newCalendar],
    activeOwnTeamId: ws.activeOwnTeamId ?? localId,
    activeSeriesId: ws.activeSeriesId && series.some((s) => s.id === ws.activeSeriesId) ? ws.activeSeriesId : ws.activeSeriesId && ws.series.some((s) => s.id === ws.activeSeriesId && s.ownTeamId === localId) ? null : ws.activeSeriesId,
  };
}

/** Deja de compartir localmente (salir/ser expulsado/eliminar): queda una copia local normal del equipo. */
export function unlinkSharedTeam(ws: TeamPrepWorkspaceState, sharedId: string): TeamPrepWorkspaceState {
  return { ...ws, teams: ws.teams.map((t) => (t.sharedTeamId === sharedId ? { ...t, sharedTeamId: undefined, sharedRevision: undefined, sharedRole: undefined } : t)) };
}
