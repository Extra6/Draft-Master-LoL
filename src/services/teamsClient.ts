/** Cliente de equipos compartidos (`/api/workspace/teams/*`). */
import { requestJson } from './authClient';
import type { TeamRole } from '../teamPrep/types';

export interface SharedTeamSummary { id: string; name: string; tag: string; region: string; role: TeamRole; members: number; revision: number; isOwner: boolean }
export interface TeamInviteForMe { id: string; teamId: string; teamName: string; role: TeamRole; invitedBy: string; createdAt: number; expiresAt: number }
export interface SharedTeamMember { userId: string; username: string; displayName: string; role: TeamRole; joinedAt: number; isOwner: boolean; isMe: boolean }
export interface SharedTeamInvite { id: string; kind: 'USER' | 'LINK'; target: string | null; code: string | null; role: TeamRole; createdAt: number; expiresAt: number }
export interface SharedTeamDetail {
  id: string; name: string; tag: string; region: string; revision: number; myRole: TeamRole;
  permissions: { manageMembers: boolean; writeData: boolean; deleteTeam: boolean };
  members: SharedTeamMember[]; invites: SharedTeamInvite[];
}

const base = '/api/workspace/teams';
const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const teamsApi = {
  list: () => requestJson<{ teams: SharedTeamSummary[]; invites: TeamInviteForMe[] }>(base),
  create: (b: { name: string; tag?: string; region?: string; data?: unknown }) => requestJson<{ id: string }>(base, json('POST', b)),
  get: (id: string) => requestJson<SharedTeamDetail>(`${base}/${encodeURIComponent(id)}`),
  remove: (id: string) => requestJson<{ ok: true }>(`${base}/${encodeURIComponent(id)}`, json('DELETE')),
  getData: (id: string) => requestJson<{ revision: number; name: string; tag: string; region: string; data: unknown }>(`${base}/${encodeURIComponent(id)}/data`),
  putData: (id: string, b: { expectedRevision: number; data: unknown; name: string; tag: string }) => requestJson<{ revision: number }>(`${base}/${encodeURIComponent(id)}/data`, json('PUT', b)),
  invite: (id: string, b: { role: TeamRole; username?: string; link?: boolean }) => requestJson<{ id: string; kind: 'USER' | 'LINK'; code?: string; target?: string }>(`${base}/${encodeURIComponent(id)}/invites`, json('POST', b)),
  revokeInvite: (id: string, inviteId: string) => requestJson<{ ok: true }>(`${base}/${encodeURIComponent(id)}/invites/${encodeURIComponent(inviteId)}`, json('DELETE')),
  respond: (inviteId: string, accept: boolean) => requestJson<{ accepted: boolean; teamId?: string }>(`${base}/invites/${encodeURIComponent(inviteId)}/${accept ? 'accept' : 'decline'}`, json('POST', {})),
  join: (code: string) => requestJson<{ teamId: string }>(`${base}/join`, json('POST', { code })),
  setRole: (id: string, userId: string, role: TeamRole) => requestJson<{ ok: true }>(`${base}/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`, json('PATCH', { role })),
  putMyPool: (id: string, playerId: string, pool: unknown) => requestJson<{ revision: number }>(`${base}/${encodeURIComponent(id)}/my-pool`, json('PUT', { playerId, pool })),
  activity: (id: string) => requestJson<{ items: TeamActivityItem[] }>(`${base}/${encodeURIComponent(id)}/activity`),
  comments: (id: string) => requestJson<{ items: TeamComment[] }>(`${base}/${encodeURIComponent(id)}/comments`),
  addComment: (id: string, body: string, scope = 'TEAM') => requestJson<{ id: string }>(`${base}/${encodeURIComponent(id)}/comments`, json('POST', { body, scope })),
  deleteComment: (id: string, commentId: string) => requestJson<{ ok: true }>(`${base}/${encodeURIComponent(id)}/comments/${encodeURIComponent(commentId)}`, json('DELETE')),
  rsvps: (id: string) => requestJson<{ items: TeamRsvp[] }>(`${base}/${encodeURIComponent(id)}/rsvps`),
  setRsvp: (id: string, eventId: string, status: 'YES' | 'NO' | 'MAYBE' | null) => requestJson<{ ok: true }>(`${base}/${encodeURIComponent(id)}/rsvps`, json('PUT', { eventId, status })),
  removeMember: (id: string, userId: string) => requestJson<{ ok: true }>(`${base}/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`, json('DELETE')),
};

export interface TeamActivityItem { id: string; kind: string; by: string; at: number; detail: Record<string, unknown> }
export interface TeamComment { id: string; scope: string; by: string; mine: boolean; canDelete: boolean; at: number; body: string }
export interface TeamRsvp { eventId: string; status: 'YES' | 'NO' | 'MAYBE'; by: string; mine: boolean }
