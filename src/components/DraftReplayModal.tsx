/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  Shield,
  Swords,
  CheckCircle2,
  AlertTriangle,
  GitCompare,
} from 'lucide-react';
import {
  Champion,
  DRAFT_ORDER,
  DraftDecisionHistoryItem,
  DraftState,
  Role,
} from '../types';
import { getChampIconUrl } from '../services/lolService';
import {
  buildBoardStateAtTurn,
  evaluateContextualBan,
} from '../utils/banEvaluationEngine';
import { computeOverallValue } from '../types/draftEvidence';
import {
  computePickEvolutionDelta,
  computeTeamStrategicState,
  extractSideParticipants,
} from '../engines/strategicStateEngine';
import { evaluateCompositionValue } from '../utils/compositionValueEngine';
import { calculateLaneValue } from '../utils/laneValueEngine';
import { calculateDeterministicBlindPickLaneValue } from '../utils/draftEvidenceBuilder';
import { getChampionCapabilities } from '../utils/championCapabilities';

import CounterfactualPanel from './CounterfactualPanel';

interface DraftReplayModalProps {
  isOpen: boolean;
  onClose: () => void;
  draft: DraftState | null;
  decisionLogs: DraftDecisionHistoryItem[];
  allChampions: Champion[];
}

export default function DraftReplayModal({
  isOpen,
  onClose,
  draft,
  decisionLogs,
  allChampions,
}: DraftReplayModalProps) {
  const maxTurn = Math.min(DRAFT_ORDER.length - 1, Math.max(0, (draft?.turnIndex || 1) - 1));
  const [step, setStep] = useState<number>(maxTurn);

  const clampedStep = Math.max(0, Math.min(maxTurn, step));

  const boardAtTurn = useMemo(() => {
    if (!draft) return null;
    // State visible immediately up to & including clampedStep
    return buildBoardStateAtTurn(draft, clampedStep + 1);
  }, [draft, clampedStep]);

  const boardBeforeTurn = useMemo(() => {
    if (!draft) return null;
    return buildBoardStateAtTurn(draft, clampedStep);
  }, [draft, clampedStep]);

  const turnMeta = DRAFT_ORDER[clampedStep];

  const logEntry = useMemo(
    () => decisionLogs.find((d) => d.turnIndex === clampedStep) || null,
    [decisionLogs, clampedStep]
  );

  // Determine which champion was acted at clampedStep chronologically
  const actedChampion = useMemo(() => {
    if (!boardAtTurn || !turnMeta) return null;
    if (logEntry) {
      return {
        championId: logEntry.championId,
        role: logEntry.role || null,
        actor: logEntry.actor || 'USER',
      };
    }
    if (turnMeta.type === 'BAN') {
      const idx =
        DRAFT_ORDER.slice(0, clampedStep + 1).filter(
          (t) => t.side === turnMeta.side && t.type === 'BAN'
        ).length - 1;
      const bans = turnMeta.side === 'BLUE' ? boardAtTurn.blueBans : boardAtTurn.redBans;
      const champId = bans[idx];
      return champId ? { championId: champId, role: null, actor: 'AI' as const } : null;
    } else {
      const idx =
        DRAFT_ORDER.slice(0, clampedStep + 1).filter(
          (t) => t.side === turnMeta.side && t.type === 'PICK'
        ).length - 1;
      const picks = turnMeta.side === 'BLUE' ? boardAtTurn.bluePicks : boardAtTurn.redPicks;
      const slot = picks[idx];
      return slot?.championId
        ? {
            championId: slot.championId,
            role: slot.role,
            actor: slot.actor || 'AI',
          }
        : null;
    }
  }, [boardAtTurn, turnMeta, clampedStep, logEntry]);

  const banContextualEval = useMemo(() => {
    if (!boardBeforeTurn || !actedChampion || !turnMeta || turnMeta.type !== 'BAN') return null;
    if (logEntry?.banFeedback) return logEntry.banFeedback;
    return evaluateContextualBan({
      bannedChampId: actedChampion.championId,
      turnIndex: clampedStep,
      banningSide: turnMeta.side,
      playerSide: draft?.playerSide || 'BLUE',
      stateAtBanTime: boardBeforeTurn,
      allChampions,
      finalDraftState: draft || undefined,
    });
  }, [boardBeforeTurn, actedChampion, turnMeta, logEntry, clampedStep, draft, allChampions]);

  // Zero-hindsight strategic reconstruction using ONLY boardAtTurn / boardBeforeTurn
  const strategicTurnSnapshot = useMemo(() => {
    if (!boardAtTurn || !turnMeta) return null;
    const activeSide = turnMeta.side;
    const enemySide = activeSide === 'BLUE' ? 'RED' : 'BLUE';
    const allyAfter = extractSideParticipants(boardAtTurn, activeSide);
    const enemyAfter = extractSideParticipants(boardAtTurn, enemySide);

    const stateAfter = computeTeamStrategicState({
      allyTeam: allyAfter,
      enemyTeam: enemyAfter,
      side: activeSide,
      roster: allChampions,
    });

    let pickDelta = null;
    if (turnMeta.type === 'PICK' && actedChampion?.championId && actedChampion.role && boardBeforeTurn) {
      const allyBefore = extractSideParticipants(boardBeforeTurn, activeSide);
      const role = actedChampion.role as Role;
      const directOpp = enemyAfter.find(e => e.role === role && e.roleConfirmed !== false);
      const cap = getChampionCapabilities(actedChampion.championId);
      const laneScore =
        typeof logEntry?.laneValue === 'number'
          ? logEntry.laneValue
          : directOpp
          ? calculateLaneValue({
              ally: { championId: actedChampion.championId, role },
              opponent: { championId: directOpp.championId, role },
            }).laneValue
          : calculateDeterministicBlindPickLaneValue(actedChampion.championId, role, cap).score;

      const compAfterScore =
        typeof logEntry?.compositionValue === 'number'
          ? logEntry.compositionValue
          : evaluateCompositionValue({ allyTeam: allyAfter, enemyTeam: enemyAfter }).compositionValue;

      pickDelta = computePickEvolutionDelta({
        allyTeamBefore: allyBefore,
        allyTeamAfter: allyAfter,
        enemyTeam: enemyAfter,
        side: activeSide,
        pickedChampId: actedChampion.championId,
        pickedRole: role,
        laneScore,
        compScoreAfter: compAfterScore,
        bestAlternativeName: logEntry?.insight?.betterAlternative?.championId,
        roster: allChampions,
      });
    }

    return { stateAfter, pickDelta };
  }, [boardAtTurn, boardBeforeTurn, turnMeta, actedChampion, logEntry, allChampions]);

  if (!isOpen || !draft || !boardAtTurn) return null;

  const overallScore =
    logEntry && typeof logEntry.laneValue === 'number' && typeof logEntry.compositionValue === 'number'
      ? computeOverallValue(logEntry.laneValue, logEntry.compositionValue)
      : logEntry?.score;

  return (
    <div
      id="draft-replay-modal"
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl max-h-[92vh] bg-lo-deep border border-lo-gold/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-lo-beige">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lo-gold/20 flex items-center justify-between bg-black/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-serif italic text-lo-gold">
                Replay Cronológico del Draft (Cero Sesgo Futuro)
              </h2>
              <p className="text-[10px] font-mono uppercase tracking-widest text-lo-silver/70">
                Inspección paso a paso usando exactamente la información visible en cada turno
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 text-lo-silver transition-colors"
            title="Cerrar replay"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
          {/* Timeline scrubber */}
          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <button
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={clampedStep <= 0}
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs font-mono flex items-center gap-1 disabled:opacity-30 hover:bg-white/10"
              >
                <ChevronLeft className="w-4 h-4" /> Anterior
              </button>
              <div className="text-center">
                <div className="text-xs font-mono font-bold text-lo-gold uppercase tracking-wider">
                  Turno {clampedStep + 1} / {maxTurn + 1} — {turnMeta?.label || 'FIN'} (
                  {turnMeta?.side === 'BLUE' ? 'Azul' : 'Rojo'} {turnMeta?.type})
                </div>
                <div className="text-[10px] text-lo-silver/70">
                  Mueve el control para reconstruir el tablero exacto de ese instante
                </div>
              </div>
              <button
                onClick={() => setStep((s) => Math.min(maxTurn, s + 1))}
                disabled={clampedStep >= maxTurn}
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs font-mono flex items-center gap-1 disabled:opacity-30 hover:bg-white/10"
              >
                Siguiente <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <input
              type="range"
              min={0}
              max={maxTurn}
              value={clampedStep}
              onChange={(e) => setStep(Number(e.target.value))}
              className="w-full accent-[#c8aa6e]"
            />

            <div className="flex gap-1 overflow-x-auto pb-1">
              {DRAFT_ORDER.slice(0, maxTurn + 1).map((t, i) => (
                <button
                  key={i}
                  onClick={() => setStep(i)}
                  className={`px-2 py-1 rounded text-[9px] font-mono border shrink-0 transition-all ${
                    i === clampedStep
                      ? 'bg-lo-gold text-lo-deep border-lo-gold font-bold'
                      : t.side === 'BLUE'
                      ? 'bg-lo-blue/10 border-lo-blue/30 text-[#00a3db]'
                      : 'bg-lo-red/10 border-lo-red/30 text-[#ee5a5a]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Snapshot Board at Turn */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-lo-blue/[0.06] border border-lo-blue/25 rounded-2xl p-4 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#00a3db] font-bold">
                Estado Azul hasta Turno {clampedStep + 1}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {boardAtTurn.blueBans.map((b, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-black/40 border border-white/10 text-[10px] text-lo-silver line-through"
                  >
                    {b}
                  </span>
                ))}
              </div>
              <div className="space-y-1.5 pt-1">
                {boardAtTurn.bluePicks.map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 p-2 rounded-lg bg-black/35 border border-white/10"
                  >
                    {p.championId && (
                      <img
                        src={getChampIconUrl(p.championId)}
                        alt={p.championId}
                        className="w-7 h-7 rounded border border-lo-blue/40"
                      />
                    )}
                    <span className="text-xs font-bold text-lo-beige">{p.championId}</span>
                    <span className="text-[10px] font-mono text-[#00a3db] ml-auto">
                      {p.role || 'FLEX'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-lo-red/[0.06] border border-lo-red/25 rounded-2xl p-4 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#ee5a5a] font-bold">
                Estado Rojo hasta Turno {clampedStep + 1}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {boardAtTurn.redBans.map((b, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-black/40 border border-white/10 text-[10px] text-lo-silver line-through"
                  >
                    {b}
                  </span>
                ))}
              </div>
              <div className="space-y-1.5 pt-1">
                {boardAtTurn.redPicks.map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 p-2 rounded-lg bg-black/35 border border-white/10"
                  >
                    {p.championId && (
                      <img
                        src={getChampIconUrl(p.championId)}
                        alt={p.championId}
                        className="w-7 h-7 rounded border border-lo-red/40"
                      />
                    )}
                    <span className="text-xs font-bold text-lo-beige">{p.championId}</span>
                    <span className="text-[10px] font-mono text-[#ee5a5a] ml-auto">
                      {p.role || 'FLEX'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {draft && actedChampion && (
            <CounterfactualPanel draft={draft} turnIndex={clampedStep} champions={allChampions} />
          )}

          {/* Turn Action Analysis */}
          {actedChampion && (
            <div className="bg-white/[0.03] border border-lo-gold/30 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <img
                    src={getChampIconUrl(actedChampion.championId)}
                    alt={actedChampion.championId}
                    className="w-11 h-11 rounded-xl border border-lo-gold/40"
                  />
                  <div>
                    <div className="text-sm font-serif italic text-lo-gold">
                      Acción en {turnMeta?.label}: {turnMeta?.type} de {actedChampion.championId}
                      {actedChampion.role ? ` (${actedChampion.role})` : ''}
                    </div>
                    <div className="text-[10px] font-mono text-lo-silver/70 uppercase">
                      Ejecutado por: {actedChampion.actor === 'USER' ? 'Jugador' : actedChampion.actor}
                    </div>
                  </div>
                </div>

                {typeof overallScore === 'number' && (
                  <div className="flex items-center gap-2 text-xs font-mono">
                    {typeof logEntry?.laneValue === 'number' && (
                      <span className="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center gap-1">
                        <Swords className="w-3 h-3" /> Línea: {logEntry.laneValue}
                      </span>
                    )}
                    {typeof logEntry?.compositionValue === 'number' && (
                      <span className="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 flex items-center gap-1">
                        <Shield className="w-3 h-3" /> Comp: {logEntry.compositionValue}
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded bg-lo-gold/15 border border-lo-gold/40 text-lo-gold font-bold">
                      Global: {overallScore}/100
                    </span>
                  </div>
                )}
              </div>

              {logEntry?.insight && (
                <div className="space-y-2 text-xs">
                  <div className="p-3 rounded-xl bg-black/35 border border-white/10">
                    <span className="text-[10px] font-mono uppercase text-lo-gold block mb-0.5">
                      Lectura de ese turno ({logEntry.insight.verdict})
                    </span>
                    <p className="text-lo-beige/90">{logEntry.insight.keyReason}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20">
                      <div className="flex items-center gap-1 text-[10px] font-mono uppercase text-emerald-300 mb-0.5">
                        <CheckCircle2 className="w-3 h-3" /> Acierto Clave
                      </div>
                      <p className="text-lo-beige/85">{logEntry.insight.whatYouSawRight}</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/20">
                      <div className="flex items-center gap-1 text-[10px] font-mono uppercase text-amber-300 mb-0.5">
                        <AlertTriangle className="w-3 h-3" /> Punto Ciego / Alternativa
                      </div>
                      <p className="text-lo-beige/85">{logEntry.insight.whatYouMissed}</p>
                    </div>
                  </div>
                </div>
              )}

              {banContextualEval && (
                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap gap-2 text-[10px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-lo-gold/10 border border-lo-gold/30 text-lo-gold">
                      Clasificación: {banContextualEval.classification}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/5 border border-white/15 text-lo-silver">
                      Eficiencia: {banContextualEval.efficiency}
                    </span>
                  </div>
                  <p className="text-lo-beige/90">{banContextualEval.inferredMotivation}</p>
                  <p className="text-[11px] text-lo-silver/80 italic">
                    Contexto exacto al Turno {clampedStep + 1}:{' '}
                    {banContextualEval.temporalContext.inferableAtBanTime}
                  </p>
                </div>
              )}

              {strategicTurnSnapshot && (
                <div className="pt-3 border-t border-white/10 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-lo-gold">
                      <GitCompare className="w-3.5 h-3.5" />
                      Lectura Estratégica y Contrafactual al Turno {clampedStep + 1}
                    </div>
                    <div className="text-[10px] font-mono text-lo-silver/85 tabular-nums">
                      Identidad: <strong className="text-lo-beige">{strategicTurnSnapshot.stateAfter.identity.primaryIdentity}</strong>
                      {' · '}E {strategicTurnSnapshot.stateAfter.tempo.earlyScore} / M {strategicTurnSnapshot.stateAfter.tempo.midScore} / L {strategicTurnSnapshot.stateAfter.tempo.lateScore}
                    </div>
                  </div>

                  {strategicTurnSnapshot.pickDelta && (
                    <div className="bg-black/30 border border-white/10 rounded-xl p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                        <span className="text-lo-beige/90">{strategicTurnSnapshot.pickDelta.whatChanged}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={strategicTurnSnapshot.pickDelta.deltaComp >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                            Δ Comp {strategicTurnSnapshot.pickDelta.deltaComp > 0 ? `+${strategicTurnSnapshot.pickDelta.deltaComp}` : strategicTurnSnapshot.pickDelta.deltaComp}
                          </span>
                          <span className={strategicTurnSnapshot.pickDelta.deltaOverall >= 0 ? 'text-lo-gold font-bold' : 'text-rose-300 font-bold'}>
                            Δ Global {strategicTurnSnapshot.pickDelta.deltaOverall > 0 ? `+${strategicTurnSnapshot.pickDelta.deltaOverall}` : strategicTurnSnapshot.pickDelta.deltaOverall}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="text-lo-silver/85">
                          <strong className="text-amber-300 uppercase font-mono text-[9px] block">Oportunidad Cerrada:</strong>
                          {strategicTurnSnapshot.pickDelta.opportunityClosed}
                        </div>
                        <div className="text-lo-silver/85">
                          <strong className="text-rose-300 uppercase font-mono text-[9px] block">Respuesta Rival Habilitada:</strong>
                          {strategicTurnSnapshot.pickDelta.enemyBestResponseNow}
                        </div>
                      </div>
                      <div className="text-[10.5px] text-emerald-300">
                        Prioridad inmediata: {strategicTurnSnapshot.pickDelta.highestPriorityNextPick}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
