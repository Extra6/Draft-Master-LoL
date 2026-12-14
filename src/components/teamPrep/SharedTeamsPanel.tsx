/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Equipos compartidos entre cuentas de Draftmaster: invitaciones, miembros, roles y código de enlace.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { teamsApi, type SharedTeamDetail, type SharedTeamSummary, type TeamInviteForMe } from '../../services/teamsClient';
import { applySharedPack, linkLocalTeamToShared, buildSharedPack, unlinkSharedTeam, sharedLocalId } from '../../teamPrep/sharedTeamSync';
import { TEAM_ROLES, TEAM_ROLE_DESCRIPTIONS } from '../../teamPrep/permissions';
import type { TeamPrepWorkspaceState, TeamProfile, TeamRole } from '../../teamPrep/types';
import type { SharedSyncStatus } from '../../teamPrep/useSharedTeamSync';
import { useTranslation } from '../../i18n';

interface Props {
  workspace: TeamPrepWorkspaceState;
  selectedTeam: TeamProfile | undefined;
  onUpdateWorkspace: (updater: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void;
  onSelectTeam: (localId: string) => void;
  onOpenAccount?: () => void;
  syncStatus?: SharedSyncStatus;
}

const btn = 'px-2.5 py-1 rounded border text-[11px] cursor-pointer transition-colors';
const btnGold = `${btn} border-lo-gold/50 text-lo-gold hover:bg-lo-gold/10`;
const btnGhost = `${btn} border-white/15 text-lo-silver hover:text-lo-beige hover:border-white/30`;
const btnDanger = `${btn} border-red-500/40 text-red-300 hover:bg-red-500/10`;
const inputCls = 'bg-black/40 border border-white/15 rounded px-2 py-1 text-xs text-lo-beige';

import SharedTeamActivity from './SharedTeamActivity';

export default function SharedTeamsPanel({ workspace, selectedTeam, onUpdateWorkspace, onSelectTeam, onOpenAccount, syncStatus }: Props) {
  const { t: tr } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [needLogin, setNeedLogin] = useState(false);
  const [teams, setTeams] = useState<SharedTeamSummary[]>([]);
  const [invites, setInvites] = useState<TeamInviteForMe[]>([]);
  const [detail, setDetail] = useState<SharedTeamDetail | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<TeamRole>('Player');
  const [joinCode, setJoinCode] = useState('');

  const sharedId = selectedTeam?.sharedTeamId;
  const fail = (e: unknown) => setMsg({ ok: false, text: (e as Error).message || tr('team.shared.error') });
  const ok = (text: string) => setMsg({ ok: true, text });

  const importTeam = useCallback(async (sid: string) => {
    const [data, det] = await Promise.all([teamsApi.getData(sid), teamsApi.get(sid)]);
    onUpdateWorkspace((prev) => applySharedPack(prev, sid, { name: data.name, tag: data.tag, region: data.region, revision: data.revision, role: det.myRole }, data.data));
  }, [onUpdateWorkspace]);

  const refresh = useCallback(async () => {
    try {
      const l = await teamsApi.list();
      setNeedLogin(false); setTeams(l.teams); setInvites(l.invites);
      for (const st of l.teams) if (!workspace.teams.some((x) => x.sharedTeamId === st.id)) await importTeam(st.id);
    } catch (e) {
      if ((e as { status?: number }).status === 401) setNeedLogin(true); else if ((e as { code?: string }).code !== 'DATABASE_NOT_CONFIGURED') fail(e);
    } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importTeam, workspace.teams.length]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!sharedId) { setDetail(null); return; }
    let live = true;
    teamsApi.get(sharedId).then((d) => { if (live) setDetail(d); }).catch(() => { if (live) setDetail(null); });
    return () => { live = false; };
  }, [sharedId, teams, msg]);

  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(null); try { await fn(); } catch (e) { fail(e); } finally { setBusy(false); } };

  const shareSelected = () => run(async () => {
    if (!selectedTeam) return;
    const pack = buildSharedPack(workspace, selectedTeam.id);
    const { id } = await teamsApi.create({ name: selectedTeam.name, tag: selectedTeam.tag, region: selectedTeam.region, data: pack });
    onUpdateWorkspace((prev) => linkLocalTeamToShared(prev, selectedTeam.id, id, 'Owner', 1));
    onSelectTeam(sharedLocalId(id));
    ok(tr('team.shared.created'));
    await refresh();
  });
  const respond = (inv: TeamInviteForMe, accept: boolean) => run(async () => {
    const r = await teamsApi.respond(inv.id, accept);
    if (r.accepted && r.teamId) { await importTeam(r.teamId); onSelectTeam(sharedLocalId(r.teamId)); ok(tr('team.shared.joined', { n: inv.teamName })); }
    await refresh();
  });
  const join = () => run(async () => {
    const r = await teamsApi.join(joinCode.trim());
    await importTeam(r.teamId); onSelectTeam(sharedLocalId(r.teamId)); setJoinCode(''); ok(tr('team.shared.joinedCode')); await refresh();
  });
  const invite = (link: boolean) => run(async () => {
    if (!sharedId) return;
    const r = await teamsApi.invite(sharedId, link ? { role, link: true } : { role, username: username.trim() });
    setUsername('');
    ok(r.kind === 'LINK' ? tr('team.shared.codeCreated', { code: r.code ?? '' }) : tr('team.shared.inviteSent', { n: r.target ?? '' }));
  });
  const leave = (userId: string, isMe: boolean) => run(async () => {
    if (!sharedId) return;
    await teamsApi.removeMember(sharedId, userId);
    if (isMe) { onUpdateWorkspace((prev) => unlinkSharedTeam(prev, sharedId)); ok(tr('team.shared.left')); await refresh(); }
  });
  const del = () => run(async () => {
    if (!sharedId || !window.confirm(tr('team.shared.deleteConfirm'))) return;
    await teamsApi.remove(sharedId);
    onUpdateWorkspace((prev) => unlinkSharedTeam(prev, sharedId)); await refresh();
  });

  return (
    <section data-testid="shared-teams-panel" className="p-4 rounded-lg border border-lo-gold/30 bg-[#060f19] space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold">{tr('team.shared.title')}</h3>
          <p className="text-[11px] text-lo-silver leading-relaxed">{tr('team.shared.subtitle')}</p>
        </div>
        {syncStatus && syncStatus.state !== 'idle' && (
          <span data-testid="shared-sync-status" className={`text-[10px] shrink-0 ${syncStatus.state === 'error' ? 'text-red-300' : 'text-amber-300'}`}>{syncStatus.message ?? tr('team.shared.syncing')}</span>
        )}
      </div>

      {loading && <p className="text-xs text-lo-silver">{tr('team.shared.loading')}</p>}
      {needLogin && (
        <div className="flex items-center gap-3 text-xs text-lo-silver" data-testid="shared-need-login">
          <span>{tr('team.shared.needLogin')}</span>
          {onOpenAccount && <button type="button" className={btnGold} onClick={onOpenAccount}>{tr('team.shared.signIn')}</button>}
        </div>
      )}
      {msg && <p data-testid="shared-msg" role="status" className={`text-xs ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</p>}

      {!needLogin && !loading && (
        <>
          {invites.length > 0 && (
            <div className="space-y-1.5" data-testid="shared-invites-for-me">
              <h4 className="text-[11px] font-semibold text-lo-beige">{tr('team.shared.pendingInvites')}</h4>
              {invites.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between gap-2 p-2 rounded border border-lo-gold/30 bg-lo-gold/5 text-xs">
                  <span className="text-lo-beige">{tr('team.shared.inviteLine', { team: inv.teamName, by: inv.invitedBy, role: inv.role })}</span>
                  <span className="flex gap-1.5 shrink-0">
                    <button type="button" disabled={busy} className={btnGold} onClick={() => void respond(inv, true)}>{tr('team.shared.accept')}</button>
                    <button type="button" disabled={busy} className={btnGhost} onClick={() => void respond(inv, false)}>{tr('team.shared.decline')}</button>
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {selectedTeam && selectedTeam.sideType === 'OWN' && !selectedTeam.sharedTeamId && (
              <button type="button" disabled={busy} data-testid="shared-share-team" className={btnGold} onClick={() => void shareSelected()}>{tr('team.shared.shareThis', { n: selectedTeam.name })}</button>
            )}
            <input aria-label={tr('team.shared.joinCode')} placeholder="DM-XXXXX-XXXXX" value={joinCode} onChange={(e) => setJoinCode(e.target.value)} className={`${inputCls} w-40 font-mono`} />
            <button type="button" disabled={busy || joinCode.trim().length < 6} className={btnGhost} onClick={() => void join()}>{tr('team.shared.join')}</button>
          </div>

          {teams.length > 0 && (
            <div className="flex flex-wrap gap-1.5" data-testid="shared-team-list">
              {teams.map((st) => (
                <button key={st.id} type="button" onClick={() => onSelectTeam(sharedLocalId(st.id))} className={`${btn} ${sharedId === st.id ? 'border-lo-gold text-lo-gold' : 'border-white/15 text-lo-beige hover:border-white/30'}`}>
                  [{st.tag}] {st.name} · {st.role} · {tr('team.shared.members', { n: st.members })}
                </button>
              ))}
            </div>
          )}

          {detail && sharedId && (
            <div className="space-y-3 border-t border-white/10 pt-3" data-testid="shared-team-detail">
              <div className="text-xs text-lo-silver">{tr('team.shared.yourRole', { role: detail.myRole })} — {TEAM_ROLE_DESCRIPTIONS[detail.myRole]}</div>
              {!detail.permissions.writeData && <div className="text-[11px] text-amber-300">{tr('team.shared.readOnly')}</div>}
              <ul className="space-y-1" data-testid="shared-members">
                {detail.members.map((m) => (
                  <li key={m.userId} className="flex items-center justify-between gap-2 text-xs p-1.5 rounded border border-white/10 bg-black/20">
                    <span className="text-lo-beige truncate">{m.displayName} <span className="text-lo-silver/70">@{m.username}</span>{m.isMe ? ` ${tr('team.shared.you')}` : ''}{m.isOwner ? ' ★' : ''}</span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {(() => {
                        const claimed = selectedTeam?.memberClaims?.[m.userId] ?? '';
                        const slots = selectedTeam?.roster ?? [];
                        const label = (pid: string) => { const p = slots.find((x) => x.id === pid); return p ? `${p.position} — ${p.displayName.trim() || tr('teamPrep.team.unnamed')}` : tr('teamPrep.team.unclaimed'); };
                        return detail.permissions.writeData ? (
                          <select aria-label={tr('teamPrep.team.claimedPlayer')} title={tr('teamPrep.team.claimedPlayer')} value={claimed} className={inputCls}
                            onChange={(e) => { const v = e.target.value; onUpdateWorkspace((prev) => ({ ...prev, teams: prev.teams.map((t) => {
                              if (t.sharedTeamId !== sharedId) return t;
                              const next = { ...(t.memberClaims ?? {}) };
                              for (const k of Object.keys(next)) if (v && next[k] === v) delete next[k];
                              if (v) next[m.userId] = v; else delete next[m.userId];
                              return { ...t, memberClaims: next };
                            }) })); }}>
                            <option value="">{tr('teamPrep.team.unclaimed')}</option>
                            {slots.map((p) => <option key={p.id} value={p.id}>{p.position} — {p.displayName.trim() || tr('teamPrep.team.unnamed')}</option>)}
                          </select>
                        ) : <span className="text-lo-silver/80">{label(claimed)}</span>;
                      })()}
                      {detail.permissions.manageMembers && !m.isOwner ? (
                        <select aria-label={tr('team.shared.roleOf', { n: m.username })} value={m.role} disabled={busy} onChange={(e) => void run(async () => { await teamsApi.setRole(sharedId, m.userId, e.target.value as TeamRole); ok(tr('team.shared.roleUpdated')); })} className={inputCls}>
                          {TEAM_ROLES.filter((r) => r !== 'Owner' || detail.myRole === 'Owner').map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      ) : <span className="text-lo-silver">{m.role}</span>}
                      {!m.isOwner && (m.isMe || detail.permissions.manageMembers) && (
                        <button type="button" disabled={busy} className={btnDanger} onClick={() => void leave(m.userId, m.isMe)}>{m.isMe ? tr('team.shared.leave') : tr('team.shared.remove')}</button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>

              {detail.permissions.manageMembers && (
                <div className="space-y-2" data-testid="shared-invite-form">
                  <h4 className="text-[11px] font-semibold text-lo-beige">{tr('team.shared.inviteHeading')}</h4>
                  <div className="flex flex-wrap items-center gap-2">
                    <input aria-label={tr('team.shared.username')} placeholder={tr('team.shared.username')} value={username} onChange={(e) => setUsername(e.target.value)} className={`${inputCls} w-44`} />
                    <select aria-label={tr('team.shared.role')} value={role} onChange={(e) => setRole(e.target.value as TeamRole)} className={inputCls}>
                      {TEAM_ROLES.filter((r) => r !== 'Owner').map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                    <button type="button" disabled={busy || !username.trim()} data-testid="shared-invite-user" className={btnGold} onClick={() => void invite(false)}>{tr('team.shared.inviteUser')}</button>
                    <button type="button" disabled={busy} data-testid="shared-invite-link" className={btnGhost} onClick={() => void invite(true)}>{tr('team.shared.makeCode')}</button>
                  </div>
                  {detail.invites.length > 0 && (
                    <ul className="space-y-1" data-testid="shared-pending">
                      {detail.invites.map((i) => (
                        <li key={i.id} className="flex items-center justify-between gap-2 text-xs p-1.5 rounded border border-white/10 bg-black/20">
                          <span className="text-lo-silver">{i.kind === 'USER' ? `@${i.target}` : tr('team.shared.codeLabel')} · {i.role}{i.code ? <> · <code className="text-lo-gold select-all">{i.code}</code> <button type="button" className="underline text-lo-silver hover:text-lo-gold" onClick={() => void navigator.clipboard?.writeText(i.code as string).then(() => ok(tr('team.shared.copied')))}>{tr('team.shared.copy')}</button></> : null}</span>
                          <button type="button" disabled={busy} className={btnGhost} onClick={() => void run(async () => { await teamsApi.revokeInvite(sharedId, i.id); ok(tr('team.shared.revoked')); })}>{tr('team.shared.revoke')}</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <SharedTeamActivity sharedId={sharedId} events={workspace.calendar} />
              {detail.permissions.deleteTeam && <button type="button" disabled={busy} className={btnDanger} onClick={() => void del()}>{tr('team.shared.delete')}</button>}
            </div>
          )}
        </>
      )}
    </section>
  );
}
