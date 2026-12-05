/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Franja discreta y colapsable en el Sandbox para conectar con Team Prep:
 *  - Muestra serie activa, equipos y bloqueos Fearless Draft
 *  - Separa explícitamente el scouting personal de jugadores de la capacidad general o estadística pro
 *  - Permite guardar el draft actual del Sandbox en Match History o volver a Draft Prep
 */

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardList, Lock, Save, Unlink, Users } from 'lucide-react';
import { SandboxTeamPrepContext } from '../../teamPrep/sandboxBridge';
import { Role } from '../../types';
import { useTranslation } from '../../i18n';

interface SandboxPrepStripProps {
  context: SandboxTeamPrepContext;
  activeSlotRole?: Role | null;
  onOpenDraftPrep: () => void;
  onOpenPools: () => void;
  onSaveDraftToHistory: () => void;
  onDetachSeries?: () => void;
  justSavedMessage?: string | null;
}

export default function SandboxPrepStrip({
  context,
  activeSlotRole,
  onOpenDraftPrep,
  onOpenPools,
  onSaveDraftToHistory,
  onDetachSeries,
  justSavedMessage,
}: SandboxPrepStripProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  const hasContext = Boolean(context.activeSeries || context.rivalTeam || context.ownTeam);
  if (!hasContext) return null;

  const activeRivalAdvisory = activeSlotRole
    ? context.rivalRoleAdvisories.find((r) => r.role === activeSlotRole)
    : null;
  const activeOwnAdvisory = activeSlotRole
    ? context.ownRoleAdvisories.find((r) => r.role === activeSlotRole)
    : null;

  return (
    <div
      className="mb-4 rounded-lg border border-lo-border bg-[#060f19] text-xs"
      data-testid="sandbox-prep-strip"
    >
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Users className="w-3.5 h-3.5 text-lo-gold shrink-0" />
          <span className="font-semibold text-lo-beige truncate">
            {context.ownTeam?.name || t('teamPrep.sandbox.ownTeamFallback')}
          </span>
          {context.rivalTeam && (
            <>
              <span className="text-lo-silver/60">{t('teamPrep.sandbox.vs')}</span>
              <span className="font-semibold text-lo-red truncate">
                {context.rivalTeam.name}
              </span>
            </>
          )}
          {context.activeSeries && context.activeGame && (
            <span className="font-mono text-[11px] text-lo-silver tabular-nums">
              · {context.activeSeries.title} · {t('teamPrep.sandbox.gameOf', { n: context.activeGame.gameNumber, total: context.activeSeries.bestOf })}
              {context.activeSeries.mode === 'FEARLESS' ? t('teamPrep.sandbox.fearlessSuffix') : ''}
            </span>
          )}
          {context.fearlessLocked.length > 0 && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-300 tabular-nums">
              <Lock className="w-3 h-3" />
              {t('teamPrep.sandbox.fearlessLockedCount', { n: context.fearlessLocked.length })}
            </span>
          )}
          {(context.ownSqueezedRoles.length > 0 || context.rivalSqueezedRoles.length > 0) && (
            <span
              className="inline-flex items-center gap-1 font-mono text-[11px] text-rose-300 tabular-nums"
              data-testid="fearless-squeeze-badge"
            >
              · {t('teamPrep.sandbox.squeezedRoles', { n: context.ownSqueezedRoles.length + context.rivalSqueezedRoles.length })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {justSavedMessage && (
            <span className="text-[11px] text-emerald-300 font-mono mr-1">
              {justSavedMessage}
            </span>
          )}
          <button
            type="button"
            onClick={onSaveDraftToHistory}
            className="px-2.5 py-1 rounded border border-white/10 text-[11px] text-lo-beige hover:border-lo-gold/50 hover:text-lo-gold transition-colors flex items-center gap-1 cursor-pointer"
            title={t('teamPrep.sandbox.saveToHistoryTitle')}
          >
            <Save className="w-3 h-3" />
            {t('teamPrep.sandbox.saveToHistory')}
          </button>
          {context.activeSeries && onDetachSeries && (
            <button
              type="button"
              onClick={onDetachSeries}
              className="px-2.5 py-1 rounded border border-white/10 text-[11px] text-amber-300/90 hover:border-amber-400/50 hover:text-amber-200 transition-colors flex items-center gap-1 cursor-pointer"
              title={t('teamPrep.sandbox.detachTitle')}
              data-testid="detach-series-btn"
            >
              <Unlink className="w-3 h-3" />
              {t('teamPrep.sandbox.detach')}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenDraftPrep}
            className="px-2.5 py-1 rounded border border-white/10 text-[11px] text-lo-silver hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
          >
            <ClipboardList className="w-3 h-3" />
            {t('teamPrep.sandbox.draftPrep')}
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="p-1 rounded border border-white/10 text-lo-silver hover:text-white cursor-pointer"
            aria-label={expanded ? t('teamPrep.sandbox.hideDetail') : t('teamPrep.sandbox.showDetail')}
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pt-2 border-t border-white/10 space-y-2.5 text-[11px]">
          <div className="text-[10px] font-mono text-lo-silver/80">
            {t('teamPrep.sandbox.dataLayer', { note: context.evidenceBoundaryNote })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-2.5 rounded border border-white/10 bg-black/25">
              <div className="font-semibold text-lo-blue mb-1">
                {t('teamPrep.sandbox.ownPool')} {activeSlotRole ? `(${activeSlotRole})` : ''}
              </div>
              {activeOwnAdvisory ? (
                activeOwnAdvisory.entries.length > 0 ? (
                  <div className="space-y-1">
                    <div className="text-lo-beige">
                      {activeOwnAdvisory.playerName || activeOwnAdvisory.role}:{' '}
                      {activeOwnAdvisory.entries
                        .slice(0, 6)
                        .map((e) => `${e.championId} (${e.tier})`)
                        .join(', ')}
                    </div>
                    {activeOwnAdvisory.uncertaintyReason && (
                      <div className="text-amber-300/85 text-[10px]">
                        {t('teamPrep.sandbox.uncertainty', { reason: activeOwnAdvisory.uncertaintyReason })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-lo-silver">
                    {activeOwnAdvisory.uncertaintyReason || t('teamPrep.sandbox.noChampsInPool')}
                  </div>
                )
              ) : (
                <div className="text-lo-silver">
                  {t('teamPrep.sandbox.selectRolePrefix')}{' '}
                  <button type="button" onClick={onOpenPools} className="text-lo-gold underline cursor-pointer">
                    Champion Pools
                  </button>
                  .
                </div>
              )}
            </div>

            <div className="p-2.5 rounded border border-white/10 bg-black/25">
              <div className="font-semibold text-lo-red mb-1">
                {t('teamPrep.sandbox.rivalScouting')} {activeSlotRole ? `(${activeSlotRole})` : ''}
              </div>
              {activeRivalAdvisory ? (
                activeRivalAdvisory.entries.length > 0 ? (
                  <div className="space-y-1">
                    <div className="text-lo-beige">
                      {activeRivalAdvisory.playerName || activeRivalAdvisory.role}:{' '}
                      {activeRivalAdvisory.entries
                        .slice(0, 6)
                        .map((e) => `${e.championId} (${e.tier})`)
                        .join(', ')}
                    </div>
                    {activeRivalAdvisory.uncertaintyReason && (
                      <div className="text-amber-300/85 text-[10px]">
                        {t('teamPrep.sandbox.uncertainty', { reason: activeRivalAdvisory.uncertaintyReason })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-lo-silver">
                    {activeRivalAdvisory.uncertaintyReason || t('teamPrep.sandbox.noScoutingForRole')}
                  </div>
                )
              ) : (
                <div className="text-lo-silver">
                  {t('teamPrep.sandbox.noRivalOrRole')}
                </div>
              )}
            </div>
          </div>

          {context.fearlessLocked.length > 0 && (
            <div className="p-2 rounded border border-amber-500/25 bg-amber-500/5 text-amber-200 space-y-1">
              <div>
                <span className="font-semibold">{t('teamPrep.sandbox.fearlessLockActive')}</span>
                <span className="font-mono">
                  {context.fearlessLocked
                    .map((f) => `${f.championId} (J${f.usedInGame})`)
                    .join(' · ')}
                </span>
              </div>
              {context.ownSqueezedRoles.map((sq) => (
                <div key={`own-sq-${sq.role}`} className="text-[10.5px] text-amber-100">
                  <span className="font-semibold text-lo-blue">{t('teamPrep.sandbox.ownPoolAlert', { role: sq.role })}</span>
                  {sq.note}
                </div>
              ))}
              {context.rivalSqueezedRoles.map((sq) => (
                <div key={`riv-sq-${sq.role}`} className="text-[10.5px] text-rose-200">
                  <span className="font-semibold text-lo-red">{t('teamPrep.sandbox.rivalChoke', { role: sq.role })}</span>
                  {sq.note}
                </div>
              ))}
            </div>
          )}
          {context.activeGame &&
            (context.activeGame.plannedBansBlue.length > 0 ||
              context.activeGame.plannedBansRed.length > 0 ||
              context.activeGame.targetEnemyChampions.length > 0 ||
              context.activeGame.keyMatchupNotes.trim().length > 0) && (
              <div className="p-2.5 rounded border border-white/10 bg-black/25 space-y-1 text-[10.5px]">
                <div className="font-semibold text-lo-gold">
                  {t('teamPrep.sandbox.tacticalPlan', { n: context.activeGame.gameNumber })}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-lo-silver">
                  {context.activeGame.plannedBansBlue.length > 0 && (
                    <span>
                      <b className="text-lo-blue">{t('teamPrep.sandbox.bansBlue')}</b> {context.activeGame.plannedBansBlue.join(', ')}
                    </span>
                  )}
                  {context.activeGame.plannedBansRed.length > 0 && (
                    <span>
                      <b className="text-lo-red">{t('teamPrep.sandbox.bansRed')}</b> {context.activeGame.plannedBansRed.join(', ')}
                    </span>
                  )}
                  {context.activeGame.targetEnemyChampions.length > 0 && (
                    <span>
                      <b className="text-amber-300">{t('teamPrep.sandbox.enemyFocus')}</b> {context.activeGame.targetEnemyChampions.join(', ')}
                    </span>
                  )}
                </div>
                {context.activeGame.keyMatchupNotes.trim().length > 0 && (
                  <p className="text-lo-beige/90 leading-snug">{context.activeGame.keyMatchupNotes}</p>
                )}
              </div>
            )}
        </div>
      )}
    </div>
  );
}
