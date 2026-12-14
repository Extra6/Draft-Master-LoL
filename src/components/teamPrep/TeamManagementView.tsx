/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Gestión de Equipos (Propios y Rivales), Miembros, Roles/Permisos,
 * Invitaciones locales y Vinculación de Identidad (contrato honesto sin simular OAuth/emails).
 */

import React, { useState } from 'react';
import { AlertCircle, Plus, Shield, Trash2, UserCheck, UserPlus } from 'lucide-react';
import {
  RIOT_REGIONS,
  createBlankTeamProfile,
  createId,
} from '../../teamPrep/storage';
import {
  ROLE_PERMISSIONS,
  TEAM_ROLES,
  TEAM_ROLE_DESCRIPTIONS,
  TEAM_ROLE_LABELS,
} from '../../teamPrep/permissions';
import {
  IntegrationCapabilities,
  RiotRegion,
  TeamPrepWorkspaceState,
  TeamProfile,
  TeamRole,
} from '../../teamPrep/types';
import { regionLabel } from '../../teamPrep/riotRegions';
import { useTranslation } from '../../i18n';
import SharedTeamsPanel from './SharedTeamsPanel';
import type { SharedSyncStatus } from '../../teamPrep/useSharedTeamSync';

interface TeamManagementViewProps {
  workspace: TeamPrepWorkspaceState;
  capabilities: IntegrationCapabilities;
  onUpdateWorkspace: (updater: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void;
  onOpenAccount?: () => void;
  syncStatus?: SharedSyncStatus;
}

export default function TeamManagementView({
  workspace,
  capabilities,
  onUpdateWorkspace,
  onOpenAccount,
  syncStatus,
}: TeamManagementViewProps) {
  const { t: tr } = useTranslation();
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    workspace.activeOwnTeamId || workspace.teams[0]?.id || ''
  );
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamTag, setNewTeamTag] = useState('');
  const [newTeamSide, setNewTeamSide] = useState<'OWN' | 'RIVAL'>('RIVAL');
  const [newTeamRegion, setNewTeamRegion] = useState<RiotRegion>('LA1');

  const [inviteHandle, setInviteHandle] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamRole>('Player');
  const [invitePlayerId, setInvitePlayerId] = useState<string>('');

  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<TeamRole>('Coach');

  const selectedTeam: TeamProfile | undefined =
    workspace.teams.find((t) => t.id === selectedTeamId) || workspace.teams[0];

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    const created = createBlankTeamProfile({
      name: newTeamName,
      tag: newTeamTag || newTeamName.slice(0, 4),
      sideType: newTeamSide,
      region: newTeamRegion,
    });
    onUpdateWorkspace((prev) => ({
      ...prev,
      teams: [...prev.teams, created],
      activeOwnTeamId:
        created.sideType === 'OWN' && !prev.activeOwnTeamId ? created.id : prev.activeOwnTeamId,
      activeRivalTeamId:
        created.sideType === 'RIVAL' && !prev.activeRivalTeamId ? created.id : prev.activeRivalTeamId,
    }));
    setSelectedTeamId(created.id);
    setNewTeamName('');
    setNewTeamTag('');
  };

  const updateSelectedTeam = (fn: (team: TeamProfile) => TeamProfile) => {
    if (!selectedTeam) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === selectedTeam.id ? { ...fn(t), updatedAt: new Date().toISOString() } : t
      ),
    }));
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeam || !newMemberName.trim()) return;
    const memberId = createId('mem');
    updateSelectedTeam((t) => ({
      ...t,
      members: [
        ...t.members,
        {
          id: memberId,
          displayName: newMemberName.trim(),
          role: newMemberRole,
          authProvider: 'LOCAL_WORKSPACE',
          claimedPlayerId: null,
          joinedAt: new Date().toISOString(),
        },
      ],
    }));
    setNewMemberName('');
  };

  const handleCreateInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeam || !inviteHandle.trim()) return;
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    updateSelectedTeam((t) => ({
      ...t,
      invitations: [
        ...t.invitations,
        {
          id: createId('inv'),
          targetHandleOrEmail: inviteHandle.trim(),
          assignedRole: inviteRole,
          targetPlayerId: invitePlayerId || null,
          status: 'LOCAL_DRAFT',
          deliveryChannel: 'UNCONFIGURED_LOCAL_ONLY',
          claimCode: code,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setInviteHandle('');
    setInvitePlayerId('');
  };

  const handleClaimPlayer = (memberId: string, playerId: string) => {
    if (!selectedTeam) return;
    updateSelectedTeam((t) => ({
      ...t,
      members: t.members.map((m) =>
        m.id === memberId ? { ...m, claimedPlayerId: playerId || null } : m
      ),
      roster: t.roster.map((p) => {
        if (p.id === playerId) {
          return {
            ...p,
            claimedByMemberId: memberId,
            riotAccount: p.riotAccount
              ? { ...p.riotAccount, status: 'CLAIMED' }
              : p.riotAccount,
          };
        }
        if (p.claimedByMemberId === memberId && p.id !== playerId) {
          return { ...p, claimedByMemberId: null };
        }
        return p;
      }),
    }));
  };

  return (
    <div className="space-y-6">
      {/* Estado real de infraestructura y cuentas */}
      <div className="p-3.5 rounded-lg border border-white/15 bg-[#060f19] flex items-start gap-3 text-xs">
        <AlertCircle className="w-4 h-4 text-lo-gold shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <div className="font-semibold text-lo-beige">
            {capabilities.databaseConfigured
              ? tr('teamPrep.team.persistServer', { mode: capabilities.databaseMode === 'POSTGRESQL' ? tr('teamPrep.team.modePostgres') : tr('teamPrep.team.modeSqlite') })
              : tr('teamPrep.team.persistLocal')}
          </div>
          <p className="text-lo-silver text-[11px] leading-relaxed">
            {tr('teamPrep.team.infraStatus', {
              accounts: capabilities.databaseConfigured ? tr('teamPrep.team.accountsEnabled') : tr('teamPrep.team.accountsPending'),
              google: capabilities.googleOAuthConfigured ? tr('teamPrep.team.googleConfigured') : tr('teamPrep.team.googleRequires'),
              rso: capabilities.riotRsoConfigured ? tr('teamPrep.team.rsoConfigured') : tr('teamPrep.team.rsoPending'),
              email: capabilities.emailDeliveryConfigured ? tr('teamPrep.team.emailActive') : tr('teamPrep.team.emailUnconfigured'),
            })}
          </p>
        </div>
      </div>

      <SharedTeamsPanel
        workspace={workspace}
        selectedTeam={selectedTeam}
        onUpdateWorkspace={onUpdateWorkspace}
        onSelectTeam={(id) => { setSelectedTeamId(id); onUpdateWorkspace((w) => (w.teams.find((x) => x.id === id)?.sideType === 'OWN' ? { ...w, activeOwnTeamId: id } : w)); }}
        onOpenAccount={onOpenAccount}
        syncStatus={syncStatus}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Lista de equipos + crear */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
              {tr('teamPrep.team.registeredTeams', { n: workspace.teams.length })}
            </h3>
            <div className="space-y-1.5">
              {workspace.teams.map((team) => {
                const isSelected = selectedTeam?.id === team.id;
                const isActiveOwn = workspace.activeOwnTeamId === team.id;
                const isActiveRival = workspace.activeRivalTeamId === team.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => setSelectedTeamId(team.id)}
                    className={`w-full p-2.5 rounded border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-lo-gold/50 bg-lo-gold/10'
                        : 'border-white/10 bg-black/20 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-lo-beige truncate">
                        [{team.tag}] {team.name}
                      </span>
                      <span
                        className={`text-[10px] font-mono ${
                          team.sideType === 'OWN' ? 'text-lo-blue' : 'text-lo-red'
                        }`}
                      >
                        {team.sideType === 'OWN' ? tr('teamPrep.team.sideOwnBadge') : tr('teamPrep.team.sideRivalBadge')}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-lo-silver font-mono tabular-nums">
                      <span>{tr('teamPrep.team.regionPlayers', { region: regionLabel(team.region), n: team.roster.filter((p) => p.displayName.trim()).length })}</span>
                      {(isActiveOwn || isActiveRival) && (
                        <span className="text-lo-gold">{tr('teamPrep.team.active')}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleCreateTeam}
            className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
              {tr('teamPrep.team.newTeamHeading')}
            </h3>
            <div className="space-y-2 text-xs">
              <input
                type="text"
                placeholder={tr('teamPrep.team.teamNamePlaceholder')}
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder={tr('teamPrep.team.tagPlaceholder')}
                  maxLength={5}
                  value={newTeamTag}
                  onChange={(e) => setNewTeamTag(e.target.value)}
                  className="px-2.5 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono uppercase focus:outline-none focus:border-lo-gold"
                />
                <select
                  value={newTeamSide}
                  onChange={(e) => setNewTeamSide(e.target.value as 'OWN' | 'RIVAL')}
                  className="px-2 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige"
                >
                  <option value="OWN">{tr('teamPrep.team.optionOwn')}</option>
                  <option value="RIVAL">{tr('teamPrep.team.optionRival')}</option>
                </select>
                <select
                  value={newTeamRegion}
                  onChange={(e) => setNewTeamRegion(e.target.value as RiotRegion)}
                  className="px-2 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
                >
                  {RIOT_REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {regionLabel(r)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-[11px] hover:bg-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {tr('teamPrep.team.createTeam')}
              </button>
            </div>
          </form>
        </div>

        {/* Detalle del equipo seleccionado */}
        <div className="lg:col-span-8 space-y-5">
          {selectedTeam ? (
            <>
              <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="text-sm font-bold text-lo-beige">
                      [{selectedTeam.tag}] {selectedTeam.name}
                    </div>
                    <div className="text-[11px] text-lo-silver font-mono">
                      {tr('teamPrep.team.typeLine', { type: selectedTeam.sideType === 'OWN' ? tr('teamPrep.team.typeOwn') : tr('teamPrep.team.typeRival'), region: regionLabel(selectedTeam.region) })}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWorkspace((prev) => ({
                          ...prev,
                          activeOwnTeamId:
                            selectedTeam.sideType === 'OWN' ? selectedTeam.id : prev.activeOwnTeamId,
                          activeRivalTeamId:
                            selectedTeam.sideType === 'RIVAL' ? selectedTeam.id : prev.activeRivalTeamId,
                        }))
                      }
                      className="px-3 py-1.5 rounded border border-lo-gold/40 text-[11px] text-lo-gold hover:bg-lo-gold/10 cursor-pointer"
                    >
                      {selectedTeam.sideType === 'OWN' ? tr('teamPrep.team.useAsOwn') : tr('teamPrep.team.useAsRival')}
                    </button>
                    {workspace.teams.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const removingId = selectedTeam.id;
                          onUpdateWorkspace((prev) => {
                            const remaining = prev.teams.filter((t) => t.id !== removingId);
                            return {
                              ...prev,
                              teams: remaining,
                              activeOwnTeamId:
                                prev.activeOwnTeamId === removingId
                                  ? remaining.find((t) => t.sideType === 'OWN')?.id ?? null
                                  : prev.activeOwnTeamId,
                              activeRivalTeamId:
                                prev.activeRivalTeamId === removingId
                                  ? remaining.find((t) => t.sideType === 'RIVAL')?.id ?? null
                                  : prev.activeRivalTeamId,
                            };
                          });
                        }}
                        className="p-1.5 rounded border border-lo-red/30 text-lo-red hover:bg-lo-red/10 cursor-pointer"
                        title={tr('teamPrep.team.deleteTeamTitle')}
                        aria-label={tr('teamPrep.team.deleteTeamAria', { name: selectedTeam.name })}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-lo-silver mb-1">
                      {tr('teamPrep.team.fieldName')}
                    </label>
                    <input
                      type="text"
                      value={selectedTeam.name}
                      onChange={(e) =>
                        updateSelectedTeam((t) => ({ ...t, name: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-lo-silver mb-1">
                      {tr('teamPrep.team.fieldTag')}
                    </label>
                    <input
                      type="text"
                      maxLength={5}
                      value={selectedTeam.tag}
                      onChange={(e) =>
                        updateSelectedTeam((t) => ({ ...t, tag: e.target.value.toUpperCase() }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-lo-silver mb-1">
                      {tr('teamPrep.team.fieldRegion')}
                    </label>
                    <select
                      value={selectedTeam.region}
                      onChange={(e) =>
                        updateSelectedTeam((t) => ({ ...t, region: e.target.value as RiotRegion }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
                    >
                      {RIOT_REGIONS.map((r) => (
                        <option key={r} value={r}>
                          {regionLabel(r)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-lo-silver mb-1">
                    {tr('teamPrep.team.strategicNotes')}
                  </label>
                  <textarea
                    rows={2}
                    placeholder={tr('teamPrep.team.strategicNotesPlaceholder')}
                    value={selectedTeam.notes}
                    onChange={(e) =>
                      updateSelectedTeam((t) => ({ ...t, notes: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-xs text-lo-beige"
                  />
                </div>
              </div>

              {/* Miembros, Invitaciones y Reclamo de Identidad */}
              {selectedTeam.sideType === 'OWN' && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                  <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-lo-gold flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5" />
                        {tr('teamPrep.team.membersHeading')}
                      </h4>
                      <span className="text-[10px] font-mono text-lo-silver tabular-nums">
                        {tr('teamPrep.team.membersCount', { n: selectedTeam.members.length })}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {selectedTeam.members.map((m) => (
                        <div
                          key={m.id}
                          className="p-2.5 rounded border border-white/10 bg-black/25 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-lo-beige">{m.displayName}</span>
                            <select
                              value={m.role}
                              onChange={(e) => {
                                const nextRole = e.target.value as TeamRole;
                                updateSelectedTeam((t) => ({
                                  ...t,
                                  members: t.members.map((x) =>
                                    x.id === m.id ? { ...x, role: nextRole } : x
                                  ),
                                }));
                              }}
                              className="px-2 py-1 rounded bg-lo-deep border border-white/15 text-[11px] text-lo-gold"
                            >
                              {TEAM_ROLES.map((role) => (
                                <option key={role} value={role}>
                                  {TEAM_ROLE_LABELS[role]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-lo-silver flex items-center gap-1">
                              <UserCheck className="w-3 h-3" />
                              {tr('teamPrep.team.claimedPlayer')}
                            </span>
                            <select
                              value={m.claimedPlayerId || ''}
                              onChange={(e) => handleClaimPlayer(m.id, e.target.value)}
                              className="px-2 py-1 rounded bg-lo-deep border border-white/15 text-[11px] text-lo-beige"
                            >
                              <option value="">{tr('teamPrep.team.unclaimed')}</option>
                              {selectedTeam.roster.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.position} — {p.displayName.trim() || tr('teamPrep.team.unnamed')}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleAddMember} className="pt-2 border-t border-white/10 flex flex-wrap gap-2">
                      <input
                        type="text"
                        placeholder={tr('teamPrep.team.memberNamePlaceholder')}
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-xs text-lo-beige"
                      />
                      <select
                        value={newMemberRole}
                        onChange={(e) => setNewMemberRole(e.target.value as TeamRole)}
                        className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-xs text-lo-beige"
                      >
                        {TEAM_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded bg-white/10 border border-white/15 text-xs text-lo-beige hover:border-lo-gold cursor-pointer"
                      >
                        {tr('teamPrep.team.add')}
                      </button>
                    </form>
                  </div>

                  {/* Invitaciones */}
                  {!selectedTeam.sharedTeamId && (
                  <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-lo-gold flex items-center gap-1.5">
                        <UserPlus className="w-3.5 h-3.5" />
                        {tr('teamPrep.team.invitesHeading')}
                      </h4>
                      <span className="text-[10px] font-mono text-amber-300">
                        {tr('teamPrep.team.noEmailDelivery')}
                      </span>
                    </div>

                    <form onSubmit={handleCreateInvite} className="space-y-2 text-xs">
                      <input
                        type="text"
                        placeholder={tr('teamPrep.team.invitePlaceholder')}
                        value={inviteHandle}
                        onChange={(e) => setInviteHandle(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={inviteRole}
                          onChange={(e) => setInviteRole(e.target.value as TeamRole)}
                          className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
                        >
                          {TEAM_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <select
                          value={invitePlayerId}
                          onChange={(e) => setInvitePlayerId(e.target.value)}
                          className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
                        >
                          <option value="">{tr('teamPrep.team.optionalSlot')}</option>
                          {selectedTeam.roster.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.position} — {p.displayName.trim() || tr('teamPrep.team.vacant')}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="w-full py-1.5 rounded border border-lo-gold/40 text-lo-gold text-[11px] font-semibold hover:bg-lo-gold/10 cursor-pointer"
                      >
                        {tr('teamPrep.team.registerInvite')}
                      </button>
                    </form>

                    {selectedTeam.invitations.length === 0 ? (
                      <p className="text-[11px] text-lo-silver/70">
                        {tr('teamPrep.team.noInvites')}
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {selectedTeam.invitations.map((inv) => (
                          <div
                            key={inv.id}
                            className="p-2 rounded border border-white/10 bg-black/25 flex items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="min-w-0">
                              <div className="text-lo-beige font-medium truncate">
                                {inv.targetHandleOrEmail} · {inv.assignedRole}
                              </div>
                              <div className="text-[10px] font-mono text-lo-silver">
                                {tr('teamPrep.team.inviteCode', { code: inv.claimCode })}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedTeam((t) => ({
                                  ...t,
                                  invitations: t.invitations.filter((x) => x.id !== inv.id),
                                }))
                              }
                              className="p-1.5 text-lo-silver hover:text-lo-red cursor-pointer"
                              aria-label={tr('teamPrep.team.deleteInviteAria', { target: inv.targetHandleOrEmail })}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  )}
                </div>
              )}

              {/* Matriz de roles y permisos */}
              <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
                  {tr('teamPrep.team.permissionsHeading')}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-lo-silver font-mono">
                        <th className="py-2 pr-3">{tr('teamPrep.team.colRole')}</th>
                        <th className="py-2 px-2">{tr('teamPrep.team.colTeam')}</th>
                        <th className="py-2 px-2">{tr('teamPrep.team.colRoster')}</th>
                        <th className="py-2 px-2">{tr('teamPrep.team.colPools')}</th>
                        <th className="py-2 px-2">{tr('teamPrep.team.colDraftPrep')}</th>
                        <th className="py-2 px-2">{tr('teamPrep.team.colMatches')}</th>
                        <th className="py-2 pl-2">{tr('teamPrep.team.colScope')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {TEAM_ROLES.map((role) => {
                        const p = ROLE_PERMISSIONS[role];
                        const cell = (v: boolean) => (v ? tr('teamPrep.team.yes') : '—');
                        return (
                          <tr key={role} className="border-b border-white/5 text-lo-beige/90">
                            <td className="py-2 pr-3 font-semibold">{TEAM_ROLE_LABELS[role]}</td>
                            <td className="py-2 px-2 font-mono">{cell(p.canManageTeamSettings)}</td>
                            <td className="py-2 px-2 font-mono">{cell(p.canEditRoster)}</td>
                            <td className="py-2 px-2 font-mono">{cell(p.canEditChampionPools)}</td>
                            <td className="py-2 px-2 font-mono">{cell(p.canEditDraftPrep)}</td>
                            <td className="py-2 px-2 font-mono">{cell(p.canManageMatches)}</td>
                            <td className="py-2 pl-2 text-lo-silver">{TEAM_ROLE_DESCRIPTIONS[role]}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 rounded-lg border border-lo-border bg-[#060f19] text-center text-xs text-lo-silver">
              {tr('teamPrep.team.createTeamPrompt')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
