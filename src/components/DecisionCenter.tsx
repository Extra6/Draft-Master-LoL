/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Decision Center — superficie del Competitive Draft Decision Engine.
 * Vista jerárquica compacta de 6 bloques + detalles expandibles.
 * Todo se calcula localmente; no se envía nada a servicios externos.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Brain, ChevronDown, ChevronUp, GitCompare, Loader2, Search, ShieldAlert, Target } from 'lucide-react';
import { Champion, DraftState, Role, Side } from '../types';
import InteractionsPanel from './InteractionsPanel';
import { getChampIconUrl } from '../services/lolService';
import {
  CandidateOutcome,
  ComparisonReport,
  DecisionReport,
  SearchPresetId,
  compareCandidates,
  recommendDecisionAsync,
} from '../engines/decision';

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
  onSelectChampion?: (champ: Champion) => void;
}

const PRESETS: { id: SearchPresetId; label: string }[] = [
  { id: 'RAPIDO', label: 'Rápido' },
  { id: 'EQUILIBRADO', label: 'Equilibrado' },
  { id: 'PROFUNDO', label: 'Profundo' },
];

const CLASS_TEXT: Record<string, string> = {
  SUPERIOR: 'text-emerald-300',
  EQUIVALENTE: 'text-cyan-300',
  ALTERNATIVA: 'text-lo-silver',
  DOMINADA: 'text-rose-300',
};
const CLASS_LABEL: Record<string, string> = {
  SUPERIOR: 'Superior',
  EQUIVALENTE: 'Equivalente',
  ALTERNATIVA: 'Alternativa',
  DOMINADA: 'Dominada',
};
const CONF_STYLE: Record<string, string> = {
  ALTA: 'text-emerald-300',
  MEDIA: 'text-amber-300',
  BAJA: 'text-rose-300',
};
const KIND_LABEL: Record<string, string> = {
  MEJOR_RESPUESTA_PLAUSIBLE: 'Más peligrosa para vos',
  ESTRATEGICA_PROBABLE: 'Más probable (modelo)',
  MEJOR_PARA_RIVAL: 'Mejor estratégica (rival)',
  DENEGACION: 'Denegación',
  ALTERNATIVA: 'Alternativa',
};
const STANDING_LABEL: Record<string, string> = {
  ESTABLECIDO: 'Establecido',
  FLEX_VIABLE: 'Flex viable',
  SITUACIONAL: 'Rol situacional',
  EXPERIMENTAL: 'Rol experimental',
  INCOMPATIBLE: 'Rol incompatible',
};
const TIMING_LABEL: Record<string, { text: string; cls: string }> = {
  ASEGURAR_AHORA: { text: 'Asegurar ahora', cls: 'text-amber-300' },
  APLAZAR_SI_CONVIENE: { text: 'Aplazar si conviene', cls: 'text-cyan-300' },
  NEUTRO: { text: 'Ritmo de turno neutro', cls: 'text-lo-silver' },
};

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

export default function DecisionCenter({ draft, champions, forcedTurn, onlyRole, autoRun, idle, onSelectChampion }: Props) {
  const [preset, setPreset] = useState<SearchPresetId>('EQUILIBRADO');
  const [report, setReport] = useState<DecisionReport | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<string>('');
  const [showAlts, setShowAlts] = useState(true);
  const [showCons, setShowCons] = useState(true);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [comparison, setComparison] = useState<ComparisonReport | null>(null);
  const [compareQuery, setCompareQuery] = useState('');
  const token = useRef(0);

  const stateSig = JSON.stringify([
    draft.bluePicks.map(p => [p.championId, p.role, p.isAssigned]),
    draft.redPicks.map(p => [p.championId, p.role, p.isAssigned]),
    draft.blueBans,
    draft.redBans,
    draft.turnIndex,
    forcedTurn,
    onlyRole,
    preset,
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
  const jgLineEvidence = best?.explanation.evidence.find(e => e.startsWith('Dependencia jungla–líneas:'));
  const conflictEvidence = best?.explanation.evidence.find(e => e.startsWith('Conflicto estratégico:'));
  const synergyEvidence = best?.explanation.evidence.find(e => e.startsWith('Sinergia estratégica:'));
  const displayAlts = report
    ? (report.alternatives.length > 0
        ? report.alternatives
        : report.all.filter(o => o !== best && !o.prunedEarly).slice(0, 2))
    : [];
  const allAltsDominated = Boolean(report && report.alternatives.length === 0 && displayAlts.length > 0);

  const renderAltRow = (o: CandidateOutcome, key: string) => {
    const ch = champOf(o.action.championId);
    const deltaBest = best ? o.searchValue - best.searchValue : 0;
    const timing = o.turnOrder ? TIMING_LABEL[o.turnOrder.timing] : null;
    return (
      <div key={key} className="flex items-start gap-3 py-2.5 border-b border-white/10 last:border-b-0">
        {ch ? (
          <button onClick={() => onSelectChampion?.(ch)} className="shrink-0 cursor-pointer" title={`Seleccionar ${o.championName}`}>
            <img
              src={getChampIconUrl(ch.id)}
              alt={ch.name}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg border border-white/15 object-cover"
            />
          </button>
        ) : (
          <div className="w-10 h-10 rounded-lg border border-white/15 bg-black/30 flex items-center justify-center text-[10px] font-semibold text-lo-silver shrink-0">
            {o.championName.slice(0, 2)}
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-xs font-semibold text-white">{o.championName}</span>
            <span className="text-[10px] font-mono text-lo-silver">
              {o.action.kind === 'BAN' ? 'Ban' : o.action.role}
              {o.roleStanding ? ` · ${STANDING_LABEL[o.roleStanding] || o.roleStanding}` : ''}
              {' · '}
              <span className={CLASS_TEXT[o.classification]}>{CLASS_LABEL[o.classification]}</span>
              {timing ? ` · ${timing.text}` : ''}
            </span>
            <span className="ml-auto font-mono text-[10.5px] tabular-nums text-lo-silver">
              robusto {fmt(o.searchValue)} ({deltaBest >= 0 ? '+' : ''}
              {fmt(deltaBest)}) · esp. {fmt(o.expectedValue)} · inm. {fmt(o.immediateValue)}
            </span>
          </div>
          <p className="text-[11px] text-white/85 leading-snug">{o.explanation.whenToChoose}</p>
          {o.action.kind === 'PICK' && (
            <p className="text-[10px] font-mono tabular-nums text-lo-silver/80">
              Línea {o.laneValue} · Composición {o.compositionValue} · Global {o.overallValue}
              {o.turnOrder?.bestSubstituteName ? ` · Sustituto ${o.turnOrder.bestSubstituteName} (−${fmt(o.turnOrder.substituteDrop)})` : ''}
            </p>
          )}
        </div>
        <button
          onClick={() => toggleCompare(o.action.championId)}
          title="Comparar"
          className={`shrink-0 p-1.5 rounded border cursor-pointer transition-colors ${
            compareIds.includes(o.action.championId)
              ? 'border-lo-gold text-lo-gold bg-lo-gold/10'
              : 'border-white/15 text-lo-silver hover:border-lo-silver'
          }`}
        >
          <GitCompare className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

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

      {report && best && (
        <div className="space-y-4">
          {/* Línea de estado y confianza */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-mono tabular-nums text-lo-silver">
            <span>
              Turno: {report.turn?.side === 'BLUE' ? 'Azul' : 'Rojo'} · {report.turn?.type === 'PICK' ? 'Pick' : 'Ban'} {report.turn?.label}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Estado actual → línea {report.currentValue.lane} · comp. {report.currentValue.composition} · global {report.currentValue.overall}
            </span>
            <span aria-hidden="true">·</span>
            <span className={CONF_STYLE[report.confidence.label]} title={report.confidence.reasons.join('\n')}>
              Confianza {report.confidence.label} ({report.confidence.value})
            </span>
          </div>

          {/* 1. Mejor elección */}
          <section aria-label="Mejor elección" className="border-t border-white/10 pt-3 space-y-2">
            <div className="flex items-start gap-3">
              {bestChamp ? (
                <button onClick={() => onSelectChampion?.(bestChamp)} className="shrink-0 cursor-pointer" title={`Seleccionar ${best.championName}`}>
                  <img
                    src={getChampIconUrl(bestChamp.id)}
                    alt={bestChamp.name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-lg border border-lo-gold/40 object-cover"
                  />
                </button>
              ) : (
                <div className="w-14 h-14 rounded-lg border border-lo-gold/40 bg-black/30 flex items-center justify-center text-xs font-semibold text-lo-gold shrink-0">
                  {best.championName.slice(0, 2)}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-sm font-bold text-lo-gold">{best.championName}</span>
                  <span className="text-[10.5px] font-mono text-lo-silver">
                    {best.action.kind === 'BAN' ? 'Ban' : best.action.role}
                    {best.roleStanding ? ` · ${STANDING_LABEL[best.roleStanding] || best.roleStanding}` : ''}
                    {' · '}
                    <span className={CLASS_TEXT[best.classification]}>{CLASS_LABEL[best.classification]}</span>
                    {bestTiming ? (
                      <>
                        {' · '}
                        <span className={bestTiming.cls}>{bestTiming.text}</span>
                      </>
                    ) : null}
                  </span>
                  <span className="ml-auto font-mono text-[11px] tabular-nums text-white/90">
                    robusto {fmt(best.searchValue)} · esperado {fmt(best.expectedValue)} · inmediato {fmt(best.immediateValue)}
                  </span>
                </div>
                <p className="text-xs text-white/95 leading-snug">{best.explanation.main}</p>
                {best.action.kind === 'PICK' && (
                  <p className="text-[10.5px] font-mono tabular-nums text-lo-silver">
                    Línea {best.laneValue} · Composición {best.compositionValue} · Global {best.overallValue}
                    {best.turnOrder ? ` · Turnos rivales antes del próximo: ${best.turnOrder.oppPicksBeforeNext} pick / ${best.turnOrder.oppBansBeforeNext} ban` : ''}
                  </p>
                )}
              </div>
              <button
                onClick={() => toggleCompare(best.action.championId)}
                title="Comparar"
                className={`shrink-0 p-1.5 rounded border cursor-pointer transition-colors ${
                  compareIds.includes(best.action.championId)
                    ? 'border-lo-gold text-lo-gold bg-lo-gold/10'
                    : 'border-white/15 text-lo-silver hover:border-lo-silver'
                }`}
              >
                <GitCompare className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          {/* 2. Alternativas competitivas */}
          {displayAlts.length > 0 && (
            <section aria-label="Alternativas competitivas" className="border-t border-white/10 pt-3">
              <button
                onClick={() => setShowAlts(!showAlts)}
                className="flex items-center gap-1.5 text-[11px] font-semibold text-lo-silver hover:text-white cursor-pointer"
              >
                {showAlts ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                2. Alternativas competitivas ({displayAlts.length})
              </button>
              {showAlts && (
                <div className="mt-2 divide-y divide-white/10">
                  {allAltsDominated && (
                    <p className="pb-1.5 text-[10px] text-lo-silver/80">
                      La elección principal supera el margen de dominio; se muestran las opciones más cercanas:
                    </p>
                  )}
                  {displayAlts.map(o => renderAltRow(o, o.championName + (o.action.role || '')))}
                </div>
              )}
            </section>
          )}

          {/* 3. Motivo estratégico y 4. Riesgos y tradeoffs */}
          <div className="border-t border-white/10 pt-3 grid md:grid-cols-2 gap-4 text-[11px] leading-relaxed">
            <section aria-label="Motivo estratégico" className="space-y-1.5">
              <h5 className="text-[11px] font-semibold text-lo-gold">3. Motivo estratégico</h5>
              <p className="text-emerald-300/95">{best.explanation.advantage}</p>
              {best.flexImpact && <p className="text-white/80">Flex y rol: {best.flexImpact}</p>}
              {synergyEvidence && <p className="text-white/80">{synergyEvidence}</p>}
              {jgLineEvidence && <p className="text-white/80">{jgLineEvidence}</p>}
            </section>

            <section aria-label="Riesgos y tradeoffs" className="space-y-1.5">
              <h5 className="text-[11px] font-semibold text-lo-gold">4. Riesgos y tradeoffs</h5>
              <p className="text-amber-300/95">{best.explanation.risk}</p>
              {best.turnOrder && (
                <p className="text-white/80 tabular-nums">
                  Orden de turno: {best.turnOrder.reason}
                </p>
              )}
              {conflictEvidence && <p className="text-rose-300/90">{conflictEvidence}</p>}
            </section>
          </div>

          {/* 5. Respuesta rival probable y 6. Consecuencias futuras */}
          {report.consequences && (
            <section aria-label="Respuestas y consecuencias futuras" className="border-t border-white/10 pt-3">
              <button
                onClick={() => setShowCons(!showCons)}
                className="flex items-center gap-1.5 text-[11px] font-semibold text-lo-silver hover:text-white cursor-pointer"
              >
                {showCons ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                5. Respuesta rival probable y 6. Consecuencias futuras
              </button>
              {showCons && (
                <div className="mt-2.5 grid md:grid-cols-2 gap-4 text-[11px] text-white/85">
                  <div className="space-y-1.5">
                    <p className="font-semibold text-lo-gold">5. Respuesta rival probable</p>
                    {report.consequences.plausibleRivalResponses.length === 0 && (
                      <p className="text-lo-silver">No hay turno rival dentro del horizonte buscado.</p>
                    )}
                    {report.consequences.plausibleRivalResponses.map((l, i) => (
                      <p key={i} className="tabular-nums leading-snug">
                        <b>{l.championName}</b> · {KIND_LABEL[l.kind]} · p≈{Math.round(l.probability * 100)}% · valor {fmt(l.valueForUs)}
                        <br />
                        <span className="text-lo-silver">{l.rationale}</span>
                      </p>
                    ))}
                    {report.consequences.rivalBranches && report.consequences.rivalBranches.length > 0 && (
                      <div className="pt-1 space-y-1 text-[10.5px] text-amber-300/90">
                        {report.consequences.rivalBranches.map((b, i) => (
                          <p key={i}>
                            <b>Rama flex ({b.championName}):</b>{' '}
                            {b.candidateRoles.map(cr => `${cr.role} (${cr.impact})`).join(' · ')}. {b.certaintyNote}
                          </p>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] text-lo-silver/80">
                      Probabilidades del modelo, no predicciones: no se conocen las preferencias del rival.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="font-semibold text-lo-gold">6. Consecuencias futuras</p>
                    {report.consequences.picksAtRisk.length > 0 && (
                      <p className="tabular-nums">
                        <b className="text-white/95">Podrían perderse: </b>
                        {report.consequences.picksAtRisk.map(p => `${p.championName} (${Math.round(p.probability * 100)}%)`).join(', ')}
                      </p>
                    )}
                    <p>
                      <b className="text-white/95">Necesidades abiertas: </b>
                      {report.consequences.openNeedsAfter.length ? report.consequences.openNeedsAfter.join(', ') : 'ninguna urgente'}
                    </p>
                    {report.consequences.winConditionsEnabled.length > 0 && (
                      <p>
                        <b className="text-white/95">Condiciones de victoria: </b>
                        {report.consequences.winConditionsEnabled.join('; ')}
                      </p>
                    )}
                    <p>
                      <b className="text-white/95">Riesgo de esperar: </b>
                      {report.consequences.waitingRisk}
                    </p>
                    {report.consequences.deferrableWindow && (
                      <p>
                        <b className="text-white/95">Ventana aplazable: </b>
                        {report.consequences.deferrableWindow}
                      </p>
                    )}
                    {report.consequences.hiddenInfoScenarios.map((h, i) => (
                      <p key={i} className="text-amber-300/90">
                        <ShieldAlert className="inline w-3 h-3 mr-1" />
                        {h}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Detalles expandibles: Evidencia técnica e Información conocida / desconocida */}
          <div className="border-t border-white/10 pt-2.5 flex flex-col gap-1.5">
            {best.explanation.evidence.length > 0 && (
              <details className="text-[10.5px] text-lo-silver">
                <summary className="cursor-pointer font-semibold text-white/85 hover:text-white">
                  Evidencia y trazabilidad
                </summary>
                <div className="mt-1.5 space-y-0.5 pl-2">
                  {best.explanation.evidence.map((e, i) => (
                    <p key={i}>• {e}</p>
                  ))}
                </div>
              </details>
            )}

            {report.state.unknownInformation.length > 0 && (
              <details className="text-[10.5px] text-lo-silver">
                <summary className="cursor-pointer font-semibold text-white/85 hover:text-white">
                  Información conocida / desconocida
                </summary>
                <div className="mt-1.5 space-y-0.5 pl-2">
                  {report.state.knownInformation.map((k, i) => (
                    <p key={'k' + i}>✓ {k}</p>
                  ))}
                  {report.state.unknownInformation.map((k, i) => (
                    <p key={'u' + i}>? {k}</p>
                  ))}
                </div>
              </details>
            )}
          </div>

          {/* Comparador directo */}
          <div className="border-t border-white/10 pt-3 space-y-2">
            <p className="text-[10.5px] font-semibold text-lo-silver flex items-center gap-1.5">
              <GitCompare className="w-3.5 h-3.5" /> Comparar candidatos desde este mismo estado
            </p>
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
                    <button
                      key={c.id}
                      onClick={() => {
                        toggleCompare(c.id);
                        setCompareQuery('');
                      }}
                      className="block w-full text-left px-3 py-1.5 text-[11px] hover:bg-white/5 cursor-pointer"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {compareIds.length > 0 && (
              <p className="text-[10px] font-mono text-lo-silver">
                Seleccionados: {compareIds.map(id => champOf(id)?.name || id).join(' · ')} (mínimo 2)
              </p>
            )}
            {comparison && comparison.compared.length > 0 && (
              <div className="space-y-1 text-[11px] tabular-nums">
                <p className="text-lo-gold font-semibold">{comparison.verdict}</p>
                {comparison.differences.map((d, i) => (
                  <p key={i} className="text-white/80">
                    • {d}
                  </p>
                ))}
              </div>
            )}
          </div>

          <p className="text-[10px] font-mono tabular-nums text-lo-silver/80 leading-snug">
            {report.coverage.summary} Cobertura de búsqueda {report.coverage.coveragePct}% · {report.coverage.elapsedMs} ms · local, sin red.
          </p>
          {report.warnings.length > 0 && <p className="text-[10.5px] text-amber-300">{report.warnings.join(' ')}</p>}
        </div>
      )}

      <InteractionsPanel draft={draft} perspective={report?.turn?.side ?? forcedTurn?.side ?? draft.playerSide} />
    </div>
  );
}
