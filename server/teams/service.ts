/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Equipos compartidos entre cuentas de Draftmaster: membresías con rol (aplicado en el servidor),
 * invitaciones (a un usuario concreto o por código/enlace) y datos del equipo con control de revisión.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import type { SqlDatabase } from '../db/client';
import { WorkspaceError } from '../workspace/service';

export const TEAM_ROLES = ['Owner', 'Coach', 'Assistant Coach', 'Analyst', 'Manager', 'Player', 'View Only'] as const;
export type SharedTeamRole = (typeof TEAM_ROLES)[number];

/** Quiénes pueden invitar, cambiar roles y expulsar. */
const MANAGE_MEMBERS: SharedTeamRole[] = ['Owner', 'Coach', 'Manager'];
/** Quiénes pueden escribir los datos compartidos (roster, series, partidas, calendario). */
const WRITE_DATA: SharedTeamRole[] = ['Owner', 'Coach', 'Assistant Coach', 'Analyst', 'Manager'];

export const MAX_TEAMS_PER_USER = 10;
export const MAX_MEMBERS_PER_TEAM = 30;
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_DATA_BYTES = 1_500_000;

export const canManageMembers = (r: string) => MANAGE_MEMBERS.includes(r as SharedTeamRole);
export const canWriteTeamData = (r: string) => WRITE_DATA.includes(r as SharedTeamRole);

const err = (status: number, code: string, message: string, details?: Record<string, unknown>) => new WorkspaceError(status, code, message, details);

interface MemberRow { team_id: string; user_id: string; role: string; joined_at: number | string }
interface TeamRow { id: string; name: string; tag: string; region: string; owner_user_id: string; data_json: string; revision: number | string; created_at: number | string; updated_at: number | string }
interface InviteRow { id: string; team_id: string; invited_by: string; target_user_id: string | null; code: string | null; role: string; status: string; created_at: number | string; expires_at: number | string }
interface UserLite { id: string; username: string; username_lower: string; display_name: string }

function cleanText(v: unknown, max: number, fallback = ''): string {
  return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : fallback;
}
function assertRole(v: unknown): SharedTeamRole {
  if (typeof v !== 'string' || !TEAM_ROLES.includes(v as SharedTeamRole)) throw err(400, 'INVALID_ROLE', 'Rol inválido.');
  return v as SharedTeamRole;
}
function newCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = randomBytes(10);
  let s = '';
  for (const x of b) s += alphabet[x % alphabet.length];
  return `DM-${s.slice(0, 5)}-${s.slice(5)}`;
}
function parseData(raw: string): unknown { try { return JSON.parse(raw); } catch { return {}; } }

/** Resumen corto de qué cambió entre dos versiones de los datos del equipo (sin guardar contenido). */
export function summarizeDataChange(oldData: unknown, newData: unknown): Record<string, number | boolean> {
  const o = (oldData && typeof oldData === 'object' ? oldData : {}) as Record<string, unknown>;
  const n = (newData && typeof newData === 'object' ? newData : {}) as Record<string, unknown>;
  const arr = (x: unknown): { id?: string }[] => (Array.isArray(x) ? (x as { id?: string }[]) : []);
  const out: Record<string, number | boolean> = {};
  for (const key of ['series', 'matches', 'calendar']) {
    const a = new Map(arr(o[key]).map((x) => [x.id, JSON.stringify(x)])); const b = new Map(arr(n[key]).map((x) => [x.id, JSON.stringify(x)]));
    let add = 0, del = 0, chg = 0;
    for (const [id, v] of b) { if (!a.has(id)) add++; else if (a.get(id) !== v) chg++; }
    for (const id of a.keys()) if (!b.has(id)) del++;
    if (add) out[`${key}Added`] = add; if (del) out[`${key}Removed`] = del; if (chg) out[`${key}Changed`] = chg;
  }
  const ot = (o.team ?? {}) as Record<string, unknown>; const nt = (n.team ?? {}) as Record<string, unknown>;
  if (JSON.stringify(ot.roster ?? null) !== JSON.stringify(nt.roster ?? null)) out.roster = true;
  if (JSON.stringify(ot.notes ?? null) !== JSON.stringify(nt.notes ?? null)) out.notes = true;
  return out;
}

export const RSVP_STATUSES = ['YES', 'NO', 'MAYBE'] as const;

export function createTeamsService(db: SqlDatabase, now: () => number = () => Date.now()) {
  async function userLite(id: string): Promise<UserLite | null> {
    return db.queryOne<UserLite>('SELECT id, username, username_lower, display_name FROM users WHERE id = $1', [id]);
  }
  async function membership(teamId: string, userId: string): Promise<MemberRow | null> {
    return db.queryOne<MemberRow>('SELECT * FROM shared_team_members WHERE team_id = $1 AND user_id = $2', [teamId, userId]);
  }
  async function requireMember(teamId: string, userId: string): Promise<MemberRow> {
    const m = await membership(teamId, userId);
    if (!m) throw err(404, 'TEAM_NOT_FOUND', 'Equipo no encontrado o no sos miembro.');
    return m;
  }
  async function requireTeam(teamId: string): Promise<TeamRow> {
    const t = await db.queryOne<TeamRow>('SELECT * FROM shared_teams WHERE id = $1', [teamId]);
    if (!t) throw err(404, 'TEAM_NOT_FOUND', 'Equipo no encontrado o no sos miembro.');
    return t;
  }
  async function countMemberships(userId: string): Promise<number> {
    const r = await db.queryOne<{ n: number | string }>('SELECT COUNT(*) AS n FROM shared_team_members WHERE user_id = $1', [userId]);
    return Number(r?.n ?? 0);
  }
  async function addMember(teamId: string, userId: string, role: SharedTeamRole): Promise<void> {
    const n = await db.queryOne<{ n: number | string }>('SELECT COUNT(*) AS n FROM shared_team_members WHERE team_id = $1', [teamId]);
    if (Number(n?.n ?? 0) >= MAX_MEMBERS_PER_TEAM) throw err(409, 'TEAM_FULL', `El equipo ya tiene el máximo de ${MAX_MEMBERS_PER_TEAM} miembros.`);
    if ((await countMemberships(userId)) >= MAX_TEAMS_PER_USER) throw err(409, 'TOO_MANY_TEAMS', `Una cuenta puede estar en hasta ${MAX_TEAMS_PER_USER} equipos.`);
    await db.execute('INSERT INTO shared_team_members (team_id, user_id, role, joined_at) VALUES ($1, $2, $3, $4)', [teamId, userId, role, now()]);
  }
  async function logActivity(teamId: string, userId: string, kind: string, detail: Record<string, unknown> | string = ''): Promise<void> {
    await db.execute('INSERT INTO shared_team_activity (id, team_id, user_id, kind, detail, created_at) VALUES ($1,$2,$3,$4,$5,$6)',
      [`act_${randomUUID()}`, teamId, userId, kind, typeof detail === 'string' ? detail : JSON.stringify(detail), now()]);
    await db.execute('DELETE FROM shared_team_activity WHERE team_id = $1 AND created_at < $2', [teamId, now() - 90 * 24 * 3600 * 1000]);
  }
  function serializeData(data: unknown): string {
    const json = JSON.stringify(data ?? {});
    if (Buffer.byteLength(json, 'utf8') > MAX_DATA_BYTES) throw err(413, 'TEAM_DATA_TOO_LARGE', 'Los datos del equipo superan el tamaño máximo.');
    return json;
  }

  return {
    async listMine(userId: string) {
      const rows = await db.query<TeamRow & { role: string; members: number | string }>(
        `SELECT t.*, m.role AS role, (SELECT COUNT(*) FROM shared_team_members x WHERE x.team_id = t.id) AS members
           FROM shared_teams t JOIN shared_team_members m ON m.team_id = t.id AND m.user_id = $1
          ORDER BY t.name`, [userId]);
      const inv = await db.query<InviteRow & { team_name: string; inviter: string }>(
        `SELECT i.*, t.name AS team_name, COALESCE(NULLIF(u.display_name, ''), u.username) AS inviter
           FROM shared_team_invites i JOIN shared_teams t ON t.id = i.team_id LEFT JOIN users u ON u.id = i.invited_by
          WHERE i.target_user_id = $1 AND i.status = 'PENDING' AND i.expires_at > $2 ORDER BY i.created_at DESC`, [userId, now()]);
      return {
        teams: rows.map((t) => ({ id: t.id, name: t.name, tag: t.tag, region: t.region, role: t.role, members: Number(t.members), revision: Number(t.revision), isOwner: t.owner_user_id === userId })),
        invites: inv.map((i) => ({ id: i.id, teamId: i.team_id, teamName: i.team_name, role: i.role, invitedBy: i.inviter, createdAt: Number(i.created_at), expiresAt: Number(i.expires_at) })),
      };
    },

    async createTeam(userId: string, input: { name?: unknown; tag?: unknown; region?: unknown; data?: unknown }) {
      const name = cleanText(input.name, 60);
      if (name.length < 2) throw err(400, 'INVALID_TEAM_NAME', 'El nombre del equipo debe tener al menos 2 caracteres.');
      if ((await countMemberships(userId)) >= MAX_TEAMS_PER_USER) throw err(409, 'TOO_MANY_TEAMS', `Una cuenta puede estar en hasta ${MAX_TEAMS_PER_USER} equipos.`);
      const id = `st_${randomUUID()}`;
      const t = now();
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO shared_teams (id, name, tag, region, owner_user_id, data_json, revision, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,1,$7,$7)`,
          [id, name, cleanText(input.tag, 8), cleanText(input.region, 6, 'LA2') || 'LA2', userId, serializeData(input.data), t]);
        await tx.execute('INSERT INTO shared_team_members (team_id, user_id, role, joined_at) VALUES ($1,$2,$3,$4)', [id, userId, 'Owner', t]);
      });
      await logActivity(id, userId, 'TEAM_CREATED', { name });
      return { id };
    },

    async getTeam(userId: string, teamId: string) {
      const me = await requireMember(teamId, userId);
      const team = await requireTeam(teamId);
      const members = await db.query<MemberRow & { username: string; display_name: string }>(
        `SELECT m.*, u.username, u.display_name FROM shared_team_members m LEFT JOIN users u ON u.id = m.user_id WHERE m.team_id = $1 ORDER BY m.joined_at`, [teamId]);
      const manage = canManageMembers(me.role);
      const invites = manage
        ? await db.query<InviteRow & { username: string | null }>(
            `SELECT i.*, u.username FROM shared_team_invites i LEFT JOIN users u ON u.id = i.target_user_id
              WHERE i.team_id = $1 AND i.status = 'PENDING' AND i.expires_at > $2 ORDER BY i.created_at DESC`, [teamId, now()])
        : [];
      return {
        id: team.id, name: team.name, tag: team.tag, region: team.region, revision: Number(team.revision), myRole: me.role,
        permissions: { manageMembers: manage, writeData: canWriteTeamData(me.role), deleteTeam: team.owner_user_id === userId },
        members: members.map((m) => ({ userId: m.user_id, username: m.username ?? '?', displayName: m.display_name || m.username || '?', role: m.role, joinedAt: Number(m.joined_at), isOwner: m.user_id === team.owner_user_id, isMe: m.user_id === userId })),
        invites: invites.map((i) => ({ id: i.id, kind: i.target_user_id ? 'USER' : 'LINK', target: i.username ?? null, code: i.target_user_id ? null : i.code, role: i.role, createdAt: Number(i.created_at), expiresAt: Number(i.expires_at) })),
      };
    },

    async getData(userId: string, teamId: string) {
      await requireMember(teamId, userId);
      const t = await requireTeam(teamId);
      return { revision: Number(t.revision), name: t.name, tag: t.tag, region: t.region, data: parseData(t.data_json), updatedAt: Number(t.updated_at) };
    },

    async putData(userId: string, teamId: string, input: { expectedRevision?: unknown; data: unknown; name?: unknown; tag?: unknown }) {
      const me = await requireMember(teamId, userId);
      if (!canWriteTeamData(me.role)) throw err(403, 'TEAM_READ_ONLY', 'Tu rol en este equipo es de solo lectura.');
      const json = serializeData(input.data);
      const cur = await requireTeam(teamId);
      if (typeof input.expectedRevision === 'number' && input.expectedRevision !== Number(cur.revision)) {
        throw err(409, 'TEAM_REVISION_CONFLICT', 'El equipo fue modificado por otro miembro.', { currentRevision: Number(cur.revision) });
      }
      const next = Number(cur.revision) + 1;
      const change = summarizeDataChange(parseData(cur.data_json), input.data);
      const res = await db.execute(
        `UPDATE shared_teams SET data_json = $1, revision = $2, updated_at = $3, name = $4, tag = $5 WHERE id = $6 AND revision = $7`,
        [json, next, now(), cleanText(input.name, 60) || cur.name, input.tag === undefined ? cur.tag : cleanText(input.tag, 8), teamId, Number(cur.revision)]);
      if (res.rowCount === 0) throw err(409, 'TEAM_REVISION_CONFLICT', 'El equipo fue modificado por otro miembro.');
      if (Object.keys(change).length) await logActivity(teamId, userId, 'DATA_UPDATED', change);
      return { revision: next };
    },

    async createInvite(userId: string, teamId: string, input: { username?: unknown; role: unknown; link?: unknown }) {
      const me = await requireMember(teamId, userId);
      if (!canManageMembers(me.role)) throw err(403, 'FORBIDDEN', 'No tenés permiso para invitar en este equipo.');
      const role = assertRole(input.role);
      if (role === 'Owner') throw err(400, 'INVALID_ROLE', 'No se puede invitar como Owner; el dueño puede transferir el equipo después.');
      if (canManageMembers(role) && me.role !== 'Owner') throw err(403, 'FORBIDDEN', 'Solo el Owner puede invitar con un rol que gestiona miembros.');
      const id = `inv_${randomUUID()}`;
      const t = now();
      if (input.link) {
        const code = newCode();
        await db.execute(`INSERT INTO shared_team_invites (id, team_id, invited_by, target_user_id, code, role, status, created_at, expires_at) VALUES ($1,$2,$3,NULL,$4,$5,'PENDING',$6,$7)`,
          [id, teamId, userId, code, role, t, t + INVITE_TTL_MS]);
        return { id, kind: 'LINK' as const, code, role };
      }
      const uname = cleanText(input.username, 40).replace(/^@/, '').toLowerCase();
      if (!uname) throw err(400, 'INVALID_USERNAME', 'Indicá el nombre de usuario de Draftmaster a invitar.');
      const target = await db.queryOne<UserLite>('SELECT id, username, username_lower, display_name FROM users WHERE username_lower = $1', [uname]);
      if (!target) throw err(404, 'USER_NOT_FOUND', 'No existe ningún usuario de Draftmaster con ese nombre.');
      if (await membership(teamId, target.id)) throw err(409, 'ALREADY_MEMBER', 'Esa persona ya es miembro del equipo.');
      const dup = await db.queryOne<{ id: string }>(`SELECT id FROM shared_team_invites WHERE team_id = $1 AND target_user_id = $2 AND status = 'PENDING' AND expires_at > $3`, [teamId, target.id, t]);
      if (dup) throw err(409, 'INVITE_EXISTS', 'Ya hay una invitación pendiente para esa persona.');
      await db.execute(`INSERT INTO shared_team_invites (id, team_id, invited_by, target_user_id, code, role, status, created_at, expires_at) VALUES ($1,$2,$3,$4,NULL,$5,'PENDING',$6,$7)`,
        [id, teamId, userId, target.id, role, t, t + INVITE_TTL_MS]);
      return { id, kind: 'USER' as const, target: target.username, role };
    },

    async respondInvite(userId: string, inviteId: string, accept: boolean) {
      const inv = await db.queryOne<InviteRow>(`SELECT * FROM shared_team_invites WHERE id = $1`, [inviteId]);
      if (!inv || inv.target_user_id !== userId || inv.status !== 'PENDING') throw err(404, 'INVITE_NOT_FOUND', 'Invitación no encontrada o ya respondida.');
      if (Number(inv.expires_at) <= now()) throw err(410, 'INVITE_EXPIRED', 'La invitación venció.');
      if (!accept) { await db.execute(`UPDATE shared_team_invites SET status = 'DECLINED' WHERE id = $1`, [inviteId]); return { accepted: false }; }
      await requireTeam(inv.team_id);
      if (!(await membership(inv.team_id, userId))) await addMember(inv.team_id, userId, assertRole(inv.role));
      await db.execute(`UPDATE shared_team_invites SET status = 'ACCEPTED' WHERE id = $1`, [inviteId]);
      await logActivity(inv.team_id, userId, 'MEMBER_JOINED', { role: inv.role });
      return { accepted: true, teamId: inv.team_id };
    },

    async joinByCode(userId: string, codeRaw: unknown) {
      const code = cleanText(codeRaw, 30).toUpperCase();
      const inv = code ? await db.queryOne<InviteRow>(`SELECT * FROM shared_team_invites WHERE code = $1 AND target_user_id IS NULL AND status = 'PENDING'`, [code]) : null;
      if (!inv) throw err(404, 'INVITE_NOT_FOUND', 'Código inválido o ya usado.');
      if (Number(inv.expires_at) <= now()) throw err(410, 'INVITE_EXPIRED', 'El código venció.');
      if (await membership(inv.team_id, userId)) throw err(409, 'ALREADY_MEMBER', 'Ya sos miembro de ese equipo.');
      await addMember(inv.team_id, userId, assertRole(inv.role));
      await db.execute(`UPDATE shared_team_invites SET status = 'ACCEPTED' WHERE id = $1`, [inv.id]);
      await logActivity(inv.team_id, userId, 'MEMBER_JOINED', { role: inv.role, viaCode: true });
      return { teamId: inv.team_id };
    },

    async revokeInvite(userId: string, teamId: string, inviteId: string) {
      const me = await requireMember(teamId, userId);
      if (!canManageMembers(me.role)) throw err(403, 'FORBIDDEN', 'No tenés permiso para gestionar invitaciones.');
      await db.execute(`UPDATE shared_team_invites SET status = 'REVOKED' WHERE id = $1 AND team_id = $2 AND status = 'PENDING'`, [inviteId, teamId]);
      return { ok: true };
    },

    async setMemberRole(userId: string, teamId: string, targetUserId: string, roleRaw: unknown) {
      const me = await requireMember(teamId, userId);
      const team = await requireTeam(teamId);
      if (!canManageMembers(me.role)) throw err(403, 'FORBIDDEN', 'No tenés permiso para cambiar roles.');
      const role = assertRole(roleRaw);
      const target = await requireMember(teamId, targetUserId);
      if (targetUserId === team.owner_user_id && role !== 'Owner') throw err(400, 'OWNER_ROLE_LOCKED', 'Transferí la propiedad a otro miembro antes de cambiar el rol del Owner.');
      if (role === 'Owner') {
        if (userId !== team.owner_user_id) throw err(403, 'FORBIDDEN', 'Solo el Owner puede transferir el equipo.');
        if (targetUserId === userId) return { ok: true };
        await db.transaction(async (tx) => {
          await tx.execute('UPDATE shared_teams SET owner_user_id = $1 WHERE id = $2', [targetUserId, teamId]);
          await tx.execute('UPDATE shared_team_members SET role = $1 WHERE team_id = $2 AND user_id = $3', ['Owner', teamId, targetUserId]);
          await tx.execute('UPDATE shared_team_members SET role = $1 WHERE team_id = $2 AND user_id = $3', ['Coach', teamId, userId]);
        });
        return { ok: true };
      }
      if (me.role !== 'Owner' && (canManageMembers(role) || canManageMembers(target.role))) throw err(403, 'FORBIDDEN', 'Solo el Owner puede asignar o quitar roles que gestionan miembros.');
      await db.execute('UPDATE shared_team_members SET role = $1 WHERE team_id = $2 AND user_id = $3', [role, teamId, targetUserId]);
      await logActivity(teamId, userId, 'ROLE_CHANGED', { target: (await userLite(targetUserId))?.username ?? '?', from: target.role, to: role });
      return { ok: true };
    },

    async removeMember(userId: string, teamId: string, targetUserId: string) {
      const me = await requireMember(teamId, userId);
      const team = await requireTeam(teamId);
      if (targetUserId === team.owner_user_id) throw err(400, 'OWNER_CANNOT_LEAVE', 'El Owner no puede salir: transferí el equipo a otro miembro o eliminá el equipo.');
      const target = await requireMember(teamId, targetUserId);
      if (targetUserId !== userId) {
        if (!canManageMembers(me.role)) throw err(403, 'FORBIDDEN', 'No tenés permiso para quitar miembros.');
        if (me.role !== 'Owner' && canManageMembers(target.role)) throw err(403, 'FORBIDDEN', 'Solo el Owner puede quitar a un miembro que gestiona el equipo.');
      }
      await db.execute('DELETE FROM shared_team_members WHERE team_id = $1 AND user_id = $2', [teamId, targetUserId]);
      await logActivity(teamId, userId, targetUserId === userId ? 'MEMBER_LEFT' : 'MEMBER_REMOVED', { target: (await userLite(targetUserId))?.username ?? '?' });
      return { ok: true };
    },

    /** Un Player edita solo el pool de la ficha que tiene reclamada (el resto del equipo es de solo lectura para su rol). */
    async putMyPool(userId: string, teamId: string, input: { playerId?: unknown; pool?: unknown }) {
      const me = await requireMember(teamId, userId);
      const team = await requireTeam(teamId);
      const playerId = cleanText(input.playerId, 80);
      if (!playerId || !Array.isArray(input.pool)) throw err(400, 'INVALID_POOL', 'Datos de pool inválidos.');
      const data = parseData(team.data_json) as { team?: { roster?: { id?: string; pool?: unknown }[]; memberClaims?: Record<string, string> } };
      if (data.team?.memberClaims?.[userId] !== playerId) throw err(403, 'NOT_YOUR_PLAYER', 'Solo podés editar el pool de la ficha que tenés reclamada.');
      const slot = data.team.roster?.find((p) => p.id === playerId);
      if (!slot) throw err(404, 'PLAYER_NOT_FOUND', 'Esa ficha ya no existe en el roster.');
      void me;
      slot.pool = input.pool;
      const next = Number(team.revision) + 1;
      const res = await db.execute('UPDATE shared_teams SET data_json = $1, revision = $2, updated_at = $3 WHERE id = $4 AND revision = $5',
        [serializeData(data), next, now(), teamId, Number(team.revision)]);
      if (res.rowCount === 0) throw err(409, 'TEAM_REVISION_CONFLICT', 'El equipo fue modificado por otro miembro: reintentá.');
      await logActivity(teamId, userId, 'POOL_UPDATED', { player: playerId });
      return { revision: next };
    },

    async listActivity(userId: string, teamId: string, limit = 30) {
      await requireMember(teamId, userId);
      const rows = await db.query<{ id: string; kind: string; detail: string; created_at: number | string; username: string | null; display_name: string | null }>(
        `SELECT a.id, a.kind, a.detail, a.created_at, u.username, u.display_name FROM shared_team_activity a LEFT JOIN users u ON u.id = a.user_id
          WHERE a.team_id = $1 ORDER BY a.created_at DESC LIMIT $2`, [teamId, Math.max(1, Math.min(100, limit))]);
      return { items: rows.map((r) => ({ id: r.id, kind: r.kind, by: r.display_name || r.username || '?', at: Number(r.created_at), detail: parseData(r.detail || '{}') })) };
    },

    async addComment(userId: string, teamId: string, input: { body?: unknown; scope?: unknown }) {
      await requireMember(teamId, userId);
      const body = cleanText(input.body, 1000);
      if (!body) throw err(400, 'EMPTY_COMMENT', 'El comentario está vacío.');
      const scope = cleanText(input.scope, 80, 'TEAM') || 'TEAM';
      const id = `cmt_${randomUUID()}`;
      await db.execute('INSERT INTO shared_team_comments (id, team_id, scope, user_id, body, created_at) VALUES ($1,$2,$3,$4,$5,$6)', [id, teamId, scope, userId, body, now()]);
      return { id };
    },
    async listComments(userId: string, teamId: string, scope?: string) {
      const me = await requireMember(teamId, userId);
      const rows = await db.query<{ id: string; scope: string; user_id: string; body: string; created_at: number | string; username: string | null; display_name: string | null }>(
        `SELECT c.*, u.username, u.display_name FROM shared_team_comments c LEFT JOIN users u ON u.id = c.user_id
          WHERE c.team_id = $1 ${scope ? 'AND c.scope = $2' : ''} ORDER BY c.created_at DESC LIMIT 100`, scope ? [teamId, scope] : [teamId]);
      return { items: rows.map((r) => ({ id: r.id, scope: r.scope, by: r.display_name || r.username || '?', mine: r.user_id === userId, canDelete: r.user_id === userId || canManageMembers(me.role), at: Number(r.created_at), body: r.body })) };
    },
    async deleteComment(userId: string, teamId: string, commentId: string) {
      const me = await requireMember(teamId, userId);
      const c = await db.queryOne<{ user_id: string }>('SELECT user_id FROM shared_team_comments WHERE id = $1 AND team_id = $2', [commentId, teamId]);
      if (!c) throw err(404, 'COMMENT_NOT_FOUND', 'Comentario no encontrado.');
      if (c.user_id !== userId && !canManageMembers(me.role)) throw err(403, 'FORBIDDEN', 'No podés borrar este comentario.');
      await db.execute('DELETE FROM shared_team_comments WHERE id = $1', [commentId]);
      return { ok: true };
    },

    async setRsvp(userId: string, teamId: string, input: { eventId?: unknown; status?: unknown }) {
      await requireMember(teamId, userId);
      const eventId = cleanText(input.eventId, 80);
      if (!eventId) throw err(400, 'INVALID_EVENT', 'Evento inválido.');
      if (input.status === null || input.status === 'NONE') { await db.execute('DELETE FROM shared_team_rsvps WHERE team_id = $1 AND event_id = $2 AND user_id = $3', [teamId, eventId, userId]); return { ok: true }; }
      if (!RSVP_STATUSES.includes(input.status as (typeof RSVP_STATUSES)[number])) throw err(400, 'INVALID_STATUS', 'Estado inválido.');
      await db.execute('DELETE FROM shared_team_rsvps WHERE team_id = $1 AND event_id = $2 AND user_id = $3', [teamId, eventId, userId]);
      await db.execute('INSERT INTO shared_team_rsvps (team_id, event_id, user_id, status, updated_at) VALUES ($1,$2,$3,$4,$5)', [teamId, eventId, userId, input.status, now()]);
      return { ok: true };
    },
    async listRsvps(userId: string, teamId: string) {
      await requireMember(teamId, userId);
      const rows = await db.query<{ event_id: string; user_id: string; status: string; username: string | null; display_name: string | null }>(
        `SELECT r.event_id, r.user_id, r.status, u.username, u.display_name FROM shared_team_rsvps r LEFT JOIN users u ON u.id = r.user_id WHERE r.team_id = $1`, [teamId]);
      return { items: rows.map((r) => ({ eventId: r.event_id, status: r.status, by: r.display_name || r.username || '?', mine: r.user_id === userId })) };
    },

    async deleteTeam(userId: string, teamId: string) {
      const team = await requireTeam(teamId);
      await requireMember(teamId, userId);
      if (team.owner_user_id !== userId) throw err(403, 'FORBIDDEN', 'Solo el Owner puede eliminar el equipo.');
      await db.transaction(async (tx) => {
        await tx.execute('DELETE FROM shared_team_invites WHERE team_id = $1', [teamId]);
        await tx.execute('DELETE FROM shared_team_activity WHERE team_id = $1', [teamId]);
        await tx.execute('DELETE FROM shared_team_comments WHERE team_id = $1', [teamId]);
        await tx.execute('DELETE FROM shared_team_rsvps WHERE team_id = $1', [teamId]);
        await tx.execute('DELETE FROM shared_team_members WHERE team_id = $1', [teamId]);
        await tx.execute('DELETE FROM shared_teams WHERE id = $1', [teamId]);
      });
      return { ok: true };
    },
  };
}
export type TeamsServiceInstance = ReturnType<typeof createTeamsService>;
