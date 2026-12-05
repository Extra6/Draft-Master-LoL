/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useTranslation } from "../i18n";
import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Compass,
  GitCompare,
  Layers,
  Shield,
  Swords,
} from 'lucide-react';
import { Role, Side } from '../types';
import type { TranslationKey } from '../i18n/es';
import {
  CounterfactualImpact,
  EngageDeliveryMode,
  TeamStrategicState,
  WinConditionStatusV2,
} from '../types/draftEvidence';

export interface LivePickEvolutionRecord {
  champId: string;
  champName: string;
  role: Role;
  roleConfirmed?: boolean;
  side: Side;
  turnLabel?: string;
  delta: CounterfactualImpact;
}

interface StrategicDraftHudProps {
  blueState: TeamStrategicState;
  redState: TeamStrategicState;
  playerSide: Side;
  lastEvolution: LivePickEvolutionRecord | null;
}

const ENGAGE_MODE_LABELS: Record<EngageDeliveryMode, TranslationKey> = {
  BLINK: 'modals.hud.engageBlink',
  DASH: 'modals.hud.engageDash',
  LINEAR_CHARGE: 'modals.hud.engageLinear',
  LONG_RANGE_CATCH: 'modals.hud.engageCatch',
  HOOK: 'modals.hud.engageHook',
  WALK_APPROACH: 'modals.hud.engageWalk',
};

const SUPPORT_LABELS: Record<TeamStrategicState['identity']['structuralSupport'], { text: TranslationKey; cls: string }> = {
  STRONG: { text: 'modals.hud.supStrong', cls: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10' },
  EMERGING: { text: 'modals.hud.supEmerging', cls: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10' },
  FRAGMENTED: { text: 'modals.hud.supFragmented', cls: 'text-amber-300 border-amber-500/30 bg-amber-500/10' },
  UNRESOLVED: { text: 'modals.hud.undefined', cls: 'text-lo-silver border-white/15 bg-white/5' },
};

const WIN_STATUS_META: Record<WinConditionStatusV2, { text: TranslationKey; cls: string }> = {
  VIABLE: { text: 'modals.hud.winViable', cls: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10' },
  VIABLE_WITH_REQUIREMENTS: { text: 'modals.hud.winReq', cls: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10' },
  SECONDARY: { text: 'modals.hud.winSecondary', cls: 'text-lo-silver border-white/15 bg-white/5' },
  CONTRADICTORY: { text: 'modals.hud.winContra', cls: 'text-rose-300 border-rose-500/30 bg-rose-500/10' },
  UNRESOLVED: { text: 'modals.hud.winUnresolved', cls: 'text-amber-300 border-amber-500/30 bg-amber-500/10' },
};

const DISTRIBUTION_LABELS: Record<TeamStrategicState['damageBalance']['distribution'], TranslationKey> = {
  DUAL: 'modals.hud.distDual',
  MIXED: 'modals.hud.distMixed',
  ALL_PHYSICAL: 'modals.hud.distPhys',
  ALL_MAGIC: 'modals.hud.distMagic',
  UNRESOLVED: 'modals.hud.undefined',
};

function formatDelta(val: number): string {
  return val > 0 ? `+${val}` : `${val}`;
}

export default function StrategicDraftHud({
  blueState,
  redState,
  playerSide,
  lastEvolution,
}: StrategicDraftHudProps) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'identity' | 'needs' | 'evolution'>('identity');

  const allyState = playerSide === 'BLUE' ? blueState : redState;
  const urgentNeeds = allyState.classifiedNeeds.filter((n) => n.urgency === 'URGENT');
  const deferrableNeeds = allyState.classifiedNeeds.filter((n) => n.urgency === 'DEFERRABLE');
  const coveredNeeds = allyState.classifiedNeeds.filter((n) => n.urgency === 'COVERED');

  const hasAnyPicks = blueState.knownCount > 0 || redState.knownCount > 0;
  if (!hasAnyPicks && !lastEvolution) {
    return null;
  }

  const waitingBadgeCls =
    allyState.waitingRisk.level === 'HIGH'
      ? 'text-rose-300 border-rose-500/30 bg-rose-500/10'
      : allyState.waitingRisk.level === 'MEDIUM'
      ? 'text-amber-300 border-amber-500/30 bg-amber-500/10'
      : 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10';

  const renderTeamColumn = (state: TeamStrategicState, sideLabel: string, isPlayer: boolean) => {
    const accentText = state.side === 'BLUE' ? 'text-[#00a3db]' : 'text-[#ee5a5a]';
    const support = SUPPORT_LABELS[state.identity.structuralSupport];

    return (
      <div className="p-3 bg-black/25 border border-white/10 rounded-lg space-y-2.5 min-w-0">
        {/* Team Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`text-[10px] font-mono font-bold uppercase tracking-wider ${accentText}`}>
              {sideLabel}
            </span>
            {isPlayer && (
              <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-lo-gold/15 border border-lo-gold/30 text-lo-gold">
                {t("modals.hud.yourTeam")}
              </span>
            )}
            <span className="text-[10px] font-mono text-lo-silver/70 tabular-nums">
              {state.knownCount}/5
            </span>
          </div>
          <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border ${support.cls}`}>
            {t(support.text)}
          </span>
        </div>

        {/* Identity + Contradictions */}
        <div>
          <div className="text-xs font-semibold text-lo-beige leading-snug">
            {state.identity.primaryIdentity}
          </div>
          <p className="text-[11px] text-lo-silver/80 leading-snug mt-0.5">
            {state.identity.summary}
          </p>
          {state.identity.contradictions.length > 0 && (
            <div className="mt-1.5 flex items-start gap-1.5 text-[10px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded px-2 py-1">
              <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
              <span>{state.identity.contradictions[0]}</span>
            </div>
          )}
        </div>

        {/* 3-Phase Tempo Meter */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-lo-silver/80">
            <span className="uppercase tracking-wider">{t("modals.hud.tempoCurve")}</span>
            <span className="tabular-nums text-lo-beige">
              E {state.tempo.earlyScore} · M {state.tempo.midScore} · L {state.tempo.lateScore}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { label: 'Early', score: state.tempo.earlyScore },
              { label: 'Mid', score: state.tempo.midScore },
              { label: 'Late', score: state.tempo.lateScore },
            ].map((phase) => (
              <div key={phase.label} className="space-y-0.5">
                <div className="h-1.5 w-full rounded bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded ${
                      state.side === 'BLUE' ? 'bg-[#00a3db]' : 'bg-[#ee5a5a]'
                    }`}
                    style={{ width: `${Math.max(8, Math.min(100, phase.score))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="text-[10px] text-lo-silver/75 leading-snug">
            {state.tempo.snowballVsStabilization}
          </div>
        </div>

        {/* Damage + Engage Taxonomy */}
        <div className="pt-1.5 border-t border-white/5 space-y-1.5 text-[10px]">
          <div className="flex items-center justify-between gap-2 text-lo-silver/85">
            <span className="font-mono uppercase text-[9px] text-lo-silver/75">{t("modals.hud.damage")}</span>
            <span className="font-medium text-lo-beige">
              {t(DISTRIBUTION_LABELS[state.damageBalance.distribution])}
              {state.damageBalance.tankShredAvailable ? ' · ' + t('modals.hud.antiTank') : ''}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-lo-silver/85">
            <span className="font-mono uppercase text-[9px] text-lo-silver/75">{t("modals.hud.accessControl")}</span>
            <span className="font-medium text-lo-beige truncate">
              {state.accessAndControl.engageTaxonomy.length > 0
                ? state.accessAndControl.engageTaxonomy
                    .slice(0, 2)
                    .map((e) => `${e.championId} (${t(ENGAGE_MODE_LABELS[e.mode])})`)
                    .join(' · ')
                : state.knownCount > 0
                ? 'Sin iniciador primario fijado'
                : 'Sin picks'}
            </span>
          </div>
        </div>

        {/* Top Win Conditions */}
        {state.winConditions.length > 0 && (
          <div className="pt-1.5 border-t border-white/5 space-y-1">
            <div className="text-[9px] font-mono uppercase tracking-wider text-lo-silver/75">
              {t("modals.hud.winConditions")}
            </div>
            <div className="divide-y divide-white/5">
              {state.winConditions.slice(0, 2).map((wc) => {
                const st = WIN_STATUS_META[wc.status];
                return (
                  <div key={wc.winCondition} className="py-1 flex items-start justify-between gap-2 text-[10px]">
                    <div className="min-w-0">
                      <span className="text-lo-beige font-medium block truncate">{wc.labelEs}</span>
                      {wc.missingTools.length > 0 && (
                        <span className="text-[9.5px] text-lo-silver/70 block">
                          {t("modals.hud.missing", { tools: wc.missingTools.join(', ') })}
                        </span>
                      )}
                    </div>
                    <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border shrink-0 tabular-nums ${st.cls}`}>
                      {t(st.text)} · {wc.score}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      id="strategic-draft-hud"
      className="mb-4 lg:mb-5 bg-lo-deep/80 border border-lo-gold/25 rounded-xl overflow-hidden shadow-lg backdrop-blur-md"
    >
      {/* Compact Header */}
      <div className="px-3.5 py-2.5 bg-black/30 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Compass className="w-4 h-4 text-lo-gold shrink-0" />
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-lo-gold">
            {t("modals.hud.header")}
          </span>
          <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border ${waitingBadgeCls}`}>
            {t('modals.hud.waitingRisk', { level: allyState.waitingRisk.level === 'HIGH' ? t('modals.hud.High') : allyState.waitingRisk.level === 'MEDIUM' ? t('modals.hud.Med') : t('modals.hud.Low') })}
          </span>
          {urgentNeeds.length > 0 && (
            <span className="text-[10px] font-mono text-rose-300 hidden sm:inline tabular-nums">
              {urgentNeeds.length} {urgentNeeds.length === 1 ? 'necesidad urgente' : 'necesidades urgentes'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!collapsed && (
            <div className="flex items-center bg-black/40 border border-white/10 rounded-lg p-0.5 text-[10px] font-mono">
              <button
                type="button"
                onClick={() => setActiveTab('identity')}
                className={`px-2 py-1 rounded transition-colors flex items-center gap-1 cursor-pointer ${
                  activeTab === 'identity'
                    ? 'bg-lo-gold/20 text-lo-gold font-bold'
                    : 'text-lo-silver/75 hover:text-lo-beige'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>{t("modals.hud.state5v5")}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('needs')}
                className={`px-2 py-1 rounded transition-colors flex items-center gap-1 cursor-pointer ${
                  activeTab === 'needs'
                    ? 'bg-lo-gold/20 text-lo-gold font-bold'
                    : 'text-lo-silver/75 hover:text-lo-beige'
                }`}
              >
                <Shield className="w-3 h-3" />
                <span>{t("modals.hud.needs")}</span>
                {urgentNeeds.length > 0 && (
                  <span className="text-rose-300 tabular-nums">({urgentNeeds.length})</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('evolution')}
                className={`px-2 py-1 rounded transition-colors flex items-center gap-1 cursor-pointer ${
                  activeTab === 'evolution'
                    ? 'bg-lo-gold/20 text-lo-gold font-bold'
                    : 'text-lo-silver/75 hover:text-lo-beige'
                }`}
              >
                <GitCompare className="w-3 h-3" />
                <span>{t("modals.hud.counterfactual")}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="p-1 rounded text-lo-silver hover:text-lo-gold hover:bg-white/5 transition-colors cursor-pointer"
            aria-label={collapsed ? t('modals.hud.expand') : t('modals.hud.collapse')}
          >
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-3.5">
          {activeTab === 'identity' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {renderTeamColumn(blueState, t('modals.hud.blueSide'), playerSide === 'BLUE')}
                {renderTeamColumn(redState, t('modals.hud.redSide'), playerSide === 'RED')}
              </div>
              {allyState.accessAndControl.damageProtectionNote && allyState.knownCount > 0 && (
                <div className="px-3 py-2 rounded-lg bg-white/[0.03] border border-white/10 text-[11px] text-lo-silver/90 flex items-start gap-2">
                  <Swords className="w-3.5 h-3.5 text-lo-gold shrink-0 mt-0.5" />
                  <span>{allyState.accessAndControl.damageProtectionNote}</span>
                </div>
              )}
            </div>
          )}

          {activeTab === 'needs' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-lg bg-rose-500/5 border border-rose-500/20 space-y-1.5">
                  <div className="text-[10px] font-mono font-bold uppercase text-rose-300">
                    {t("modals.hud.urgent", { n: urgentNeeds.length })}
                  </div>
                  {urgentNeeds.length > 0 ? (
                    <ul className="space-y-1.5 text-[11px] text-lo-beige/90">
                      {urgentNeeds.map((n) => (
                        <li key={n.id} className="leading-snug">
                          <span className="font-semibold block">{n.label}</span>
                          <span className="text-lo-silver/80 text-[10px] block">{n.reason}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-lo-silver/70">{t("modals.hud.noUrgent")}</p>
                  )}
                </div>

                <div className="p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/20 space-y-1.5">
                  <div className="text-[10px] font-mono font-bold uppercase text-amber-300">
                    {t("modals.hud.deferrable", { n: deferrableNeeds.length })}
                  </div>
                  {deferrableNeeds.length > 0 ? (
                    <ul className="space-y-1.5 text-[11px] text-lo-beige/90">
                      {deferrableNeeds.map((n) => (
                        <li key={n.id} className="leading-snug">
                          <span className="font-semibold block">{n.label}</span>
                          <span className="text-lo-silver/80 text-[10px] block">{n.reason}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-lo-silver/70">{t("modals.hud.noDeferrable")}</p>
                  )}
                </div>

                <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 space-y-1.5">
                  <div className="text-[10px] font-mono font-bold uppercase text-emerald-300">
                    {t("modals.hud.covered", { n: coveredNeeds.length })}
                  </div>
                  {coveredNeeds.length > 0 ? (
                    <ul className="space-y-1.5 text-[11px] text-lo-beige/90">
                      {coveredNeeds.map((n) => (
                        <li key={n.id} className="leading-snug">
                          <span className="font-semibold block">{n.label}</span>
                          <span className="text-lo-silver/80 text-[10px] block">{n.reason}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-lo-silver/70">{t("modals.hud.noCovered")}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                <div className="p-2.5 rounded-lg bg-black/25 border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono uppercase font-bold text-lo-gold">
                    Riesgo de Esperar / Pinch en Bans
                  </div>
                  <p className="text-lo-beige/90 leading-snug">{allyState.waitingRisk.reason}</p>
                  {allyState.enemyChokeRisks.map((risk, idx) => (
                    <p key={idx} className="text-amber-300/90 text-[10px] leading-snug">
                      • {risk}
                    </p>
                  ))}
                </div>
                <div className="p-2.5 rounded-lg bg-black/25 border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono uppercase font-bold text-cyan-300">
                    {t("modals.hud.threats")}
                  </div>
                  {allyState.urgentThreats.length > 0 ? (
                    <ul className="space-y-1 text-lo-beige/90">
                      {allyState.urgentThreats.slice(0, 3).map((t, idx) => (
                        <li key={idx} className="leading-snug">• {t}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-lo-silver/70">
                      {redState.knownCount === 0 && blueState.knownCount === 0
                        ? t('modals.hud.noRivalPicks')
                        : t('modals.hud.noThreats')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'evolution' && (
            <div className="space-y-2.5 text-xs">
              {lastEvolution ? (
                <div className="bg-black/25 border border-white/10 rounded-lg divide-y divide-white/5">
                  <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Activity className="w-3.5 h-3.5 text-lo-gold" />
                      <span className="font-semibold text-lo-beige">
                        {t('modals.hud.lastPick', { side: lastEvolution.side === 'BLUE' ? t('modals.hud.blue') : t('modals.hud.red') })}{' '}
                        {lastEvolution.champName} ({lastEvolution.roleConfirmed === false ? t('modals.hud.roleUnconfirmed') : lastEvolution.role})
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
                      <span className={lastEvolution.delta.deltaLane >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                        {t("modals.hud.dLane", { v: formatDelta(lastEvolution.delta.deltaLane) })}
                      </span>
                      <span className={lastEvolution.delta.deltaComp >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                        {t("modals.hud.dComp", { v: formatDelta(lastEvolution.delta.deltaComp) })}
                      </span>
                      <span className={lastEvolution.delta.deltaOverall >= 0 ? 'text-lo-gold font-bold' : 'text-rose-300 font-bold'}>
                        {t("modals.hud.dGlobal", { v: formatDelta(lastEvolution.delta.deltaOverall) })}
                      </span>
                    </div>
                  </div>

                  <div className="px-3 py-2 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                    <div>
                      <span className="text-[9.5px] font-mono uppercase text-lo-gold block">
                        {t("modals.hud.whatChanged")}
                      </span>
                      <p className="text-lo-beige/90 leading-snug">{lastEvolution.delta.whatChanged}</p>
                      <p className="text-[10px] text-cyan-300/90 mt-1">
                        Plan: {lastEvolution.delta.winConditionShift}
                      </p>
                    </div>
                    <div>
                      <span className="text-[9.5px] font-mono uppercase text-amber-300 block">
                        Oportunidad Cerrada y Respuesta Rival
                      </span>
                      <p className="text-lo-beige/90 leading-snug">{lastEvolution.delta.opportunityClosed}</p>
                      <p className="text-[10px] text-rose-300/90 mt-1">
                        Respuesta rival: {lastEvolution.delta.enemyBestResponseNow}
                      </p>
                    </div>
                  </div>

                  <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-emerald-300">
                      {t("modals.hud.nextPriority", { pick: lastEvolution.delta.highestPriorityNextPick })}
                    </span>
                    {lastEvolution.delta.alternativeComparison && (
                      <span className="text-lo-silver/80 italic">
                        {lastEvolution.delta.alternativeComparison}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="px-3 py-3 rounded-lg bg-black/20 border border-white/10 text-[11px] text-lo-silver/75">
                  {t("modals.hud.emptyEvolution")}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
