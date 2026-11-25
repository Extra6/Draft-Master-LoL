/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Decision Center — superficie del Competitive Draft Decision Engine.
 * Tres niveles: vista táctica (≈5 s), detalle estratégico y evidencia técnica (expandibles).
 * Todo se calcula localmente; no se envía nada a servicios externos.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Brain, GitCompare, Loader2, Search, ShieldAlert, Target } from 'lucide-react';
import { Champion, DraftState, Role, Side } from '../types';
import InteractionsPanel from './InteractionsPanel';
import { getChampIconUrl, handleChampIconError } from '../services/lolService';
import {
  ComparisonReport,
  DecisionReport,
  SearchPresetId,
  compareCandidates,
  recommendDecisionAsync,
  buildTacticalView,
} from '../engines/decision';
import type { SandboxDecisionContext } from '../teamPrep/types';

interface Props {
  draft: DraftState;
  champions: Champion[];
  /** Turno forzado (modo libre / sandbox). */
  forcedTurn?: { side: Side; type: 'PICK' | 'BAN' } | null;
  onlyRole?: Role | null;
  /** Ejecutar automáticamente cuando cambia el estado. */
  autoRun: boolean;
  /** Sandbox sin espacio activo: no hay decisión que calcular, solo lectura del tablero. */
  idle?: boolean;
  /** Contexto causal opcional proveniente de Team Prep (pools, scouting rival y Fearless). */
  teamPrep?: SandboxDecisionContext;
  onSelectChampion?: (champ: Champion) => void;
}

const PRESETS: { id: SearchPresetId; label: string }[] = [
  { id: 'RAPIDO', label: 'Rápido' },
  { id: 'EQUILIBRADO', label: 'Equilibrado' },
  { id: 'PROFUNDO', label: 'Profundo' },
];

const CONF_STYLE: Record<string, string> = {
  ALTA: 'text-emerald-300',
  MEDIA: 'text-amber-300',
  BAJA: 'text-rose-300',
};
const TIMING_LABEL: Record<string, { text: string; cls: string }> = {
  ASEGURAR_AHORA: { text: 'Asegurar ahora', cls: 'text-amber-300' },
  APLAZAR_SI_CONVIENE: { text: 'Aplazar si conviene', cls: 'text-cyan-300' },
  NEUTRO: { text: 'Ritmo de turno neutro', cls: 'text-lo-silver' },
};

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

export default function DecisionCenter({ draft, champions, forcedTurn, onlyRole, autoRun, idle, teamPrep, onSelectChampion }: Props) {
  const [preset, setPreset] = useState<SearchPresetId>('EQUILIBRADO');
  const [report, setReport] = useState<DecisionReport | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<string>('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [comparison, setComparison] = useState<ComparisonReport | null>(null);
  const [compareQuery, setCompareQuery] = useState('');
  const token = useRef(0);

  const stateSig = JSON.stringify([
    draft.bluePicks.map(p => [p.championId, p.role, p.isAssigned]),
    draft.redPicks.map(p => [p.championId, p.role, p.isAssigned]),
    draft.blueBans,
    draft.redBans,
    draft.fearlessLockedIds,
    draft.turnIndex,
    forcedTurn,
    onlyRole,
    preset,
    teamPrep?.signature || null,
  ]);

  const run = async () => {
    const my = ++token.current;
    setRunning(true);
    setComparison(null);
    setProgress('Iniciando búsqueda…');
    try {
      const rep = await recommendDecisionAsync(draft, champions, {
        preset,
        forcedTurn: forcedTurn || undefined,
        onlyRoles: onlyRole ? [onlyRole] : undefined,
        teamPrep,
        onProgress: p => token.current === my && setProgress(`Profundidad ${p.depth}/${p.total}…`),
      });
      if (token.current === my) setReport(rep);
    } catch (e) {
      console.error('Decision engine error', e);
      if (token.current === my) setReport(null);
    } finally {
      if (token.current === my) {
        setRunning(false);
        setProgress('');
      }
    }
  };

  useEffect(() => {
    setReport(null);
    setComparison(null);
    setCompareIds([]);
    if (!autoRun) return;
    const h = setTimeout(run, 250);
    return () => {
      clearTimeout(h);
      token.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateSig, autoRun]);

  const champOf = (id: string) => champions.find(c => c.id.toLowerCase() === id.toLowerCase());

  const runCompare = (ids: string[]) => {
    if (ids.length < 2) {
      setComparison(null);
      return;
    }
    setComparison(
      compareCandidates(draft, ids, champions, {
        preset: 'RAPIDO',
        forcedTurn: forcedTurn || undefined,
        onlyRoles: onlyRole ? [onlyRole] : undefined,
        teamPrep,
      })
    );
  };

  const toggleCompare = (id: string) => {
    const next = compareIds.includes(id) ? compareIds.filter(x => x !== id) : [...compareIds, id].slice(-3);
    setCompareIds(next);
    runCompare(next);
  };

  const matches =
    compareQuery.trim().length >= 2
      ? champions.filter(c => c.name.toLowerCase().includes(compareQuery.trim().toLowerCase())).slice(0, 5)
      : [];

  if (idle) {
    return (
      <div className="mb-6 p-4 rounded-xl bg-lo-border/30 border border-lo-gold/25 space-y-3" id="decision-center">
        <div className="flex items-center gap-2 text-lo-gold text-xs font-semibold tracking-wide">
          <Brain className="w-4 h-4 shrink-0" /> Decision Center
        </div>
        <p className="text-[11px] text-lo-silver leading-relaxed">
          Elegí un espacio de pick o ban (Azul o Rojo) para obtener la mejor decisión y su motivo estratégico. Mientras tanto se muestran las interacciones relevantes del tablero actual.
        </p>
        <InteractionsPanel draft={draft} perspective="BOTH" />
      </div>
    );
  }

  const best = report?.best || null;
  const bestChamp = best ? champOf(best.action.championId) : undefined;
  const bestTiming = best?.turnOrder ? TIMING_LABEL[best.turnOrder.timing] : null;
  const view = report ? buildTacticalView(report) : null;

  return (
    <div className="mb-6 p-4 rounded-xl bg-lo-border/30 border border-lo-gold/25 space-y-4" id="decision-center">
      {/* Cabecera de control */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
        <Brain className="w-4 h-4 text-lo-gold shrink-0" />
        <h4 className="text-xs font-semibold tracking-wide text-lo-gold">Decision Center</h4>
        <div className="ml-auto flex items-center gap-1.5">
          {PRESETS.map(p => (
            <button
              key={p.id}
              onClick={() => setPreset(p.id)}
              className={`text-[10px] font-medium px-2.5 py-1 rounded border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                preset === p.id ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            onClick={run}
            disabled={running}
            className="text-[10px] font-semibold px-3 py-1 rounded border border-lo-gold/50 text-lo-gold hover:bg-lo-gold/10 cursor-pointer disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            {running ? <Loader2 className="w-3 h-3 animate-spin" /> : <Target className="w-3 h-3" />}
            {running ? progress || 'Analizando…' : 'Analizar'}
          </button>
        </div>
      </div>

      {!report && !running && (
        <p className="text-[11px] text-lo-silver leading-relaxed">
          Qué ocurre: el motor evalúa candidatos, simula respuestas rivales plausibles y compara estados futuros. Pulsá «Analizar» para obtener la mejor decisión del turno actual.
        </p>
      )}

      {report && !best && (
        <p className="text-[11px] text-lo-silver">{report.warnings[0] || 'Sin candidatos evaluables en este turno.'}</p>
      )}

      {report && best && view && (
        <div className="space-y-3" data-testid="decision-tactical">
          <p className="text-[10.5px] font-mono text-lo-silver">
            Turno: {report.turn?.side === 'BLUE' ? 'Azul' : 'Rojo'} · {report.turn?.type === 'PICK' ? 'Pick' : 'Ban'} {report.turn?.label}
            {' · '}
            <span className={CONF_STYLE[view.confidence.label]} title={report.confidence.reasons.join('\n')}>
              Confianza {view.confidence.label}
            </span>
          </p>

          {/* NIVEL 1 — Vista táctica */}
          <section aria-label="Recomendación" className="border-t border-white/10 pt-3 space-y-3">
            <div className="flex items-start gap-3">
              {bestChamp ? (
                <button onClick={() => onSelectChampion?.(bestChamp)} className="shrink-0 cursor-pointer" title={`Seleccionar ${view.championName}`}>
                  <img src={getChampIconUrl(bestChamp.id)} alt={bestChamp.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, bestChamp.id)} className="w-16 h-16 rounded-lg border-2 border-lo-gold/60 object-cover" />
                </button>
              ) : (
                <div className="w-16 h-16 rounded-lg border-2 border-lo-gold/60 bg-black/30 flex items-center justify-center text-sm font-semibold text-lo-gold shrink-0">
                  {view.championName.slice(0, 2)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold tracking-wider text-lo-silver">{view.action === 'BAN' ? 'BANEAR' : 'RECOMENDACIÓN'}</p>
                <p className="text-xl font-bold text-lo-gold leading-tight">
                  {view.championName}
                  {view.role && <span className="ml-2 text-xs font-mono text-lo-silver align-middle">{view.role}{view.roleNote ? ` · ${view.roleNote}` : ''}</span>}
                </p>
                <p className="text-[11px] mt-0.5">
                  {view.verdict === 'CLARA' && <span className="text-emerald-300">Ventaja clara{view.informativeGap !== undefined ? ` (+${fmt(view.informativeGap)} sobre la siguiente)` : ''}</span>}
                  {view.verdict === 'LEVE' && <span className="text-lo-silver">Ventaja leve sobre las alternativas</span>}
                  {view.verdict === 'SIN_DIFERENCIA' && <span className="text-cyan-300">Sin diferencia medible frente a otras opciones</span>}
                  {bestTiming && best.action.kind === 'PICK' && bestTiming.text !== 'Ritmo de turno neutro' && <span className={bestTiming.cls}> · {bestTiming.text}</span>}
                </p>
              </div>
              <button
                onClick={() => toggleCompare(best.action.championId)}
                title="Comparar"
                className={`shrink-0 p-1.5 rounded border cursor-pointer transition-colors ${compareIds.includes(best.action.championId) ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:border-lo-silver'}`}
              >
                <GitCompare className="w-3.5 h-3.5" />
              </button>
            </div>

            {view.banNote && <p className="text-[11px] text-amber-300/95">{view.banNote}</p>}

            {view.teamPrepNote && (
              <p className="text-[11px] text-cyan-200/90 leading-snug" data-testid="decision-team-prep-note">
                {view.teamPrepNote}
              </p>
            )}

            {teamPrep && (teamPrep.fearlessLockedIds.length > 0 || teamPrep.rivalUncertaintyNotes.length > 0) && (
              <p className="text-[10.5px] font-mono text-lo-silver/85 leading-snug">
                {teamPrep.fearlessLockedIds.length > 0
                  ? `Fearless activo: ${teamPrep.fearlessLockedIds.length} bloqueado(s) fuera de evaluación. `
                  : ''}
                {teamPrep.rivalUncertaintyNotes[0] || ''}
              </p>
            )}

            {view.reasons.length > 0 && (
              <div>
                <p className="text-[10.5px] font-semibold text-lo-gold">Por qué</p>
                <ul className="text-xs text-white/95 leading-snug list-disc pl-4 space-y-0.5">
                  {view.reasons.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            )}

            {view.equivalenceNote && <p className="text-[11px] text-cyan-300/95 leading-snug">{view.equivalenceNote}</p>}

            {view.alternatives.length > 0 && (
              <div aria-label="Alternativas">
                <p className="text-[10.5px] font-semibold text-lo-gold">{view.alternatives.length > 1 ? 'Alternativas' : 'Alternativa'}</p>
                <div className="space-y-1">
                  {view.alternatives.map(a => {
                    const ch = champOf(a.championId);
                    return (
                      <div key={a.championId + (a.role || '')} className="flex items-center gap-2 text-xs">
                        {ch && (
                          <button onClick={() => onSelectChampion?.(ch)} className="shrink-0 cursor-pointer" title={`Seleccionar ${a.championName}`}>
                            <img src={getChampIconUrl(ch.id)} alt={ch.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, ch.id)} className="w-7 h-7 rounded border border-white/15 object-cover" />
                          </button>
                        )}
                        <span className="min-w-0 flex-1 leading-snug">
                          <b className="text-white">{a.championName}</b>
                          {a.role && <span className="font-mono text-[10px] text-lo-silver"> {a.role}</span>}
                          {a.motive && <span className="text-white/80"> — {a.motive}</span>}
                        </span>
                        <button
                          onClick={() => toggleCompare(a.championId)}
                          title="Comparar"
                          className={`shrink-0 p-1 rounded border cursor-pointer ${compareIds.includes(a.championId) ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:border-lo-silver'}`}
                        >
                          <GitCompare className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <p className="text-[10.5px] font-semibold text-amber-300">Riesgo</p>
              <p className="text-xs text-amber-200/95 leading-snug">{view.risk}</p>
            </div>

            {view.rivalThreat && (
              <p className="text-[11px] text-rose-300/95 leading-snug">
                <ShieldAlert className="inline w-3 h-3 mr-1" />
                {view.rivalThreat}
              </p>
            )}
          </section>

          {/* NIVEL 2 — Detalle estratégico */}
          <details className="border-t border-white/10 pt-2" data-testid="decision-strategic-detail">
            <summary className="cursor-pointer text-[11px] font-semibold text-lo-silver hover:text-white">Detalle estratégico</summary>
            <div className="mt-2 grid md:grid-cols-2 gap-x-4 gap-y-2 text-[11px] text-white/85 leading-snug">
              {view.detail.map((d, i) => (
                <div key={i} className="space-y-0.5">
                  <p className="font-semibold text-lo-gold">{d.title}</p>
                  {d.lines.map((l, j) => <p key={j} className="tabular-nums">• {l}</p>)}
                </div>
              ))}
            </div>
          </details>

          {/* NIVEL 3 — Evidencia técnica */}
          <details className="border-t border-white/10 pt-2" data-testid="decision-technical-evidence">
            <summary className="cursor-pointer text-[11px] font-semibold text-lo-silver hover:text-white">Evidencia técnica</summary>
            <div className="mt-2 space-y-2 text-[10.5px] text-lo-silver leading-snug">
              {view.evidence.map((d, i) => (
                <div key={i} className="space-y-0.5">
                  <p className="font-semibold text-white/85">{d.title}</p>
                  {d.lines.map((l, j) => <p key={j} className="tabular-nums">• {l}</p>)}
                </div>
              ))}
            </div>
          </details>

          {/* Comparador directo */}
          <details className="border-t border-white/10 pt-2" open={compareIds.length > 0}>
            <summary className="cursor-pointer text-[11px] font-semibold text-lo-silver hover:text-white flex items-center gap-1.5">
              <GitCompare className="w-3.5 h-3.5 inline" /> Comparar candidatos desde este mismo estado
            </summary>
            <div className="mt-2 space-y-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-lo-silver" />
                <input
                  value={compareQuery}
                  onChange={e => setCompareQuery(e.target.value)}
                  placeholder="Agregar campeón a la comparación…"
                  className="w-full bg-lo-deep/60 border border-lo-gray/50 rounded-lg py-1.5 pl-8 pr-3 text-[11px] focus:outline-none font-mono"
                />
                {matches.length > 0 && (
                  <div className="absolute z-20 mt-1 w-full bg-lo-deep border border-lo-gray/50 rounded-lg overflow-hidden">
                    {matches.map(c => (
                      <button key={c.id} onClick={() => { toggleCompare(c.id); setCompareQuery(''); }} className="block w-full text-left px-3 py-1.5 text-[11px] hover:bg-white/5 cursor-pointer">
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {compareIds.length > 0 && (
                <p className="text-[10px] font-mono text-lo-silver">Seleccionados: {compareIds.map(id => champOf(id)?.name || id).join(' · ')} (mínimo 2)</p>
              )}
              {comparison && comparison.compared.length > 0 && (
                <div className="space-y-1 text-[11px] tabular-nums">
                  <p className="text-lo-gold font-semibold">{comparison.verdict}</p>
                  {comparison.differences.map((d, i) => <p key={i} className="text-white/80">• {d}</p>)}
                </div>
              )}
            </div>
          </details>

          {report.warnings.length > 0 && <p className="text-[10.5px] text-amber-300">{report.warnings.join(' ')}</p>}
        </div>
      )}

      <InteractionsPanel draft={draft} perspective={report?.turn?.side ?? forcedTurn?.side ?? draft.playerSide} />
    </div>
  );
}
