/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Decision Center — superficie del Competitive Draft Decision Engine.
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

const CLASS_STYLE: Record<string, string> = {
  SUPERIOR: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
  EQUIVALENTE: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
  ALTERNATIVA: 'text-lo-silver border-white/15 bg-white/5',
  DOMINADA: 'text-rose-300 border-rose-500/30 bg-rose-500/10',
};
const CLASS_LABEL: Record<string, string> = {
  SUPERIOR: 'Superior', EQUIVALENTE: 'Equivalente', ALTERNATIVA: 'Alternativa', DOMINADA: 'Dominada',
};
const CONF_STYLE: Record<string, string> = {
  ALTA: 'text-emerald-300', MEDIA: 'text-amber-300', BAJA: 'text-rose-300',
};
const KIND_LABEL: Record<string, string> = {
  MEJOR_RESPUESTA_PLAUSIBLE: 'Más peligrosa para vos',
  ESTRATEGICA_PROBABLE: 'Más probable (modelo)',
  MEJOR_PARA_RIVAL: 'Mejor estratégica (rival)',
  DENEGACION: 'Denegación',
  ALTERNATIVA: 'Alternativa',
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
    draft.blueBans, draft.redBans, draft.turnIndex, forcedTurn, onlyRole, preset,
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
      if (token.current === my) { setRunning(false); setProgress(''); }
    }
  };

  useEffect(() => {
    setReport(null);
    setComparison(null);
    setCompareIds([]);
    if (!autoRun) return;
    const h = setTimeout(run, 250);
    return () => { clearTimeout(h); token.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateSig, autoRun]);

  const champOf = (id: string) => champions.find(c => c.id.toLowerCase() === id.toLowerCase());

  const runCompare = (ids: string[]) => {
    if (ids.length < 2) { setComparison(null); return; }
    setComparison(compareCandidates(draft, ids, champions, { preset: 'RAPIDO', forcedTurn: forcedTurn || undefined, onlyRoles: onlyRole ? [onlyRole] : undefined }));
  };
  const toggleCompare = (id: string) => {
    const next = compareIds.includes(id) ? compareIds.filter(x => x !== id) : [...compareIds, id].slice(-3);
    setCompareIds(next);
    runCompare(next);
  };

  const renderRow = (o: CandidateOutcome, primary?: boolean, key?: string) => {
    const ch = champOf(o.action.championId);
    return (
      <div key={key} className={`rounded-xl border p-3 ${primary ? 'border-lo-gold/50 bg-lo-gold/5' : 'border-white/10 bg-black/25'}`}>
        <div className="flex items-start gap-3">
          {ch && (
            <button onClick={() => onSelectChampion?.(ch)} className="shrink-0 cursor-pointer">
              <img src={getChampIconUrl(ch.id)} className="w-12 h-12 rounded-lg border border-white/15 object-cover" />
            </button>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-tight text-lo-gold">{o.championName}</span>
              <span className="text-[9px] font-mono text-lo-silver uppercase">{o.action.kind === 'BAN' ? 'Ban' : o.action.role}</span>
              {o.roleStanding && o.roleStanding !== 'ESTABLECIDO' && o.roleStanding !== 'FLEX_VIABLE' && (
                <span className="text-[8.5px] font-mono px-1 py-0.5 rounded border border-amber-500/30 text-amber-300/90 uppercase">
                  rol {o.roleStanding === 'SITUACIONAL' ? 'situacional' : o.roleStanding === 'EXPERIMENTAL' ? 'experimental' : 'incompatible'}
                </span>
              )}
              <span className={`text-[8.5px] uppercase font-bold px-1.5 py-0.5 rounded border ${CLASS_STYLE[o.classification]}`}>
                {CLASS_LABEL[o.classification]}{o.dominatedBy ? ` · ${o.dominatedBy}` : ''}
              </span>
              <span className="ml-auto font-mono text-[10px] tabular-nums text-lo-silver">
                robusto {fmt(o.searchValue)} · esperado {fmt(o.expectedValue)} · inmediato {fmt(o.immediateValue)}
              </span>
            </div>
            <p className="text-[11px] text-white/90 leading-snug">{o.explanation.main}</p>
            {primary ? (
              <>
                {o.explanation.evidence.length > 0 && (
                  <details className="text-[10px] text-lo-silver">
                    <summary className="cursor-pointer font-bold uppercase tracking-wider">Evidencia</summary>
                    {o.explanation.evidence.map((e, i) => <p key={i}>• {e}</p>)}
                  </details>
                )}
                <p className="text-[10.5px] text-emerald-300/90 leading-snug"><b>Ventaja:</b> {o.explanation.advantage}</p>
                <p className="text-[10.5px] text-amber-300/90 leading-snug"><b>Riesgo:</b> {o.explanation.risk}</p>
              </>
            ) : (
              <p className="text-[10.5px] text-lo-silver leading-snug"><b>Cuándo elegirlo:</b> {o.explanation.whenToChoose}</p>
            )}
            {o.action.kind === 'PICK' && (
              <p className="text-[9.5px] font-mono text-lo-silver/80">
                Línea {o.laneValue} · Composición {o.compositionValue} · Global {o.overallValue}
              </p>
            )}
          </div>
          <button
            onClick={() => toggleCompare(o.action.championId)}
            title="Comparar"
            className={`shrink-0 p-1.5 rounded border cursor-pointer ${compareIds.includes(o.action.championId) ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:border-lo-silver'}`}
          >
            <GitCompare className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const matches = compareQuery.trim().length >= 2
    ? champions.filter(c => c.name.toLowerCase().includes(compareQuery.trim().toLowerCase())).slice(0, 5)
    : [];

  if (idle) {
    return (
      <div className="mb-6 p-4 rounded-xl bg-lo-border/30 border border-lo-gold/25 shadow-xl backdrop-blur-md space-y-3" id="decision-center">
        <div className="flex items-center gap-2 text-lo-gold text-[10px] font-bold uppercase tracking-wider"><Brain className="w-4 h-4" /> Decision Center</div>
        <p className="text-[10.5px] text-lo-silver">Elegí un espacio de pick o ban (Azul o Rojo) para obtener la mejor decisión y su motivo. Mientras tanto se muestran las interacciones relevantes del tablero actual.</p>
        <InteractionsPanel draft={draft} perspective="BOTH" />
      </div>
    );
  }

  return (
    <div className="mb-6 p-4 rounded-xl bg-lo-border/30 border border-lo-gold/25 shadow-xl backdrop-blur-md space-y-3" id="decision-center">
      <div className="flex flex-wrap items-center gap-2">
        <Brain className="w-4 h-4 text-lo-gold" />
        <h4 className="text-[10px] font-bold uppercase tracking-wider text-lo-gold">Decision Center</h4>
        <div className="ml-auto flex items-center gap-1">
          {PRESETS.map(p => (
            <button key={p.id} onClick={() => setPreset(p.id)}
              className={`text-[9px] uppercase font-bold px-2 py-1 rounded border cursor-pointer ${preset === p.id ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver'}`}>
              {p.label}
            </button>
          ))}
          <button onClick={run} disabled={running}
            className="text-[9px] uppercase font-bold px-2.5 py-1 rounded border border-lo-gold/50 text-lo-gold hover:bg-lo-gold/10 cursor-pointer disabled:opacity-50 flex items-center gap-1">
            {running ? <Loader2 className="w-3 h-3 animate-spin" /> : <Target className="w-3 h-3" />}
            {running ? progress || 'Analizando…' : 'Analizar'}
          </button>
        </div>
      </div>

      {!report && !running && (
        <p className="text-[10.5px] text-lo-silver">
          Qué ocurre: el motor evalúa candidatos, simula respuestas rivales plausibles y compara estados futuros. Pulsá «Analizar» para obtener la mejor decisión del turno actual.
        </p>
      )}

      {report && !report.best && (
        <p className="text-[11px] text-lo-silver">{report.warnings[0] || 'Sin candidatos evaluables en este turno.'}</p>
      )}

      {report?.best && (
        <>
          <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-lo-silver">
            <span>Turno: {report.turn?.side === 'BLUE' ? 'Azul' : 'Rojo'} · {report.turn?.type === 'PICK' ? 'Pick' : 'Ban'} {report.turn?.label}</span>
            <span>Estado actual → línea {report.currentValue.lane} · comp. {report.currentValue.composition} · global {report.currentValue.overall}</span>
            <span className={CONF_STYLE[report.confidence.label]} title={report.confidence.reasons.join('\n')}>
              Confianza {report.confidence.label} ({report.confidence.value})
            </span>
          </div>

          {report.state.unknownInformation.length > 0 && (
            <details className="text-[10px] text-lo-silver">
              <summary className="cursor-pointer font-bold uppercase tracking-wider">Información conocida / desconocida</summary>
              {report.state.knownInformation.map((k, i) => <p key={'k' + i}>✓ {k}</p>)}
              {report.state.unknownInformation.map((k, i) => <p key={'u' + i}>? {k}</p>)}
            </details>
          )}
          {renderRow(report.best, true)}

          {report.alternatives.length > 0 && (
            <div>
              <button onClick={() => setShowAlts(!showAlts)} className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider text-lo-silver cursor-pointer">
                {showAlts ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />} Alternativas competitivas
              </button>
              {showAlts && <div className="mt-2 space-y-2">{report.alternatives.map(o => renderRow(o, false, o.championName + o.action.role))}</div>}
            </div>
          )}

          {report.consequences && (
            <div>
              <button onClick={() => setShowCons(!showCons)} className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider text-lo-silver cursor-pointer">
                {showCons ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />} Consecuencias futuras
              </button>
              {showCons && (
                <div className="mt-2 grid md:grid-cols-2 gap-3 text-[10.5px] text-white/85">
                  <div className="space-y-1">
                    <p className="font-bold text-lo-gold text-[10px] uppercase">Respuestas rivales plausibles</p>
                    {report.consequences.plausibleRivalResponses.length === 0 && <p className="text-lo-silver">No hay turno rival dentro del horizonte buscado.</p>}
                    {report.consequences.plausibleRivalResponses.map((l, i) => (
                      <p key={i}><b>{l.championName}</b> · {KIND_LABEL[l.kind]} · p≈{Math.round(l.probability * 100)}% · valor {fmt(l.valueForUs)}<br /><span className="text-lo-silver">{l.rationale}</span></p>
                    ))}
                    <p className="text-[9.5px] text-lo-silver/80">Probabilidades del modelo, no predicciones: no se conocen las preferencias del rival.</p>
                  </div>
                  <div className="space-y-1">
                    {report.consequences.picksAtRisk.length > 0 && (
                      <p><b className="text-lo-gold text-[10px] uppercase">Podrían perderse: </b>{report.consequences.picksAtRisk.map(p => `${p.championName} (${Math.round(p.probability * 100)}%)`).join(', ')}</p>
                    )}
                    <p><b className="text-lo-gold text-[10px] uppercase">Necesidades abiertas: </b>{report.consequences.openNeedsAfter.length ? report.consequences.openNeedsAfter.join(', ') : 'ninguna urgente'}</p>
                    {report.consequences.winConditionsEnabled.length > 0 && (
                      <p><b className="text-lo-gold text-[10px] uppercase">Condiciones de victoria: </b>{report.consequences.winConditionsEnabled.join('; ')}</p>
                    )}
                    <p><b className="text-lo-gold text-[10px] uppercase">Riesgo de esperar: </b>{report.consequences.waitingRisk}</p>
                    {report.consequences.hiddenInfoScenarios.map((h, i) => <p key={i} className="text-amber-300/90"><ShieldAlert className="inline w-3 h-3 mr-1" />{h}</p>)}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="border-t border-white/10 pt-3 space-y-2">
            <p className="text-[10px] uppercase font-bold tracking-wider text-lo-silver flex items-center gap-1"><GitCompare className="w-3 h-3" /> Comparar candidatos desde este mismo estado</p>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-lo-silver" />
              <input value={compareQuery} onChange={e => setCompareQuery(e.target.value)} placeholder="Agregar campeón a la comparación…"
                className="w-full bg-lo-deep/60 border border-lo-gray/50 rounded-lg py-1.5 pl-7 pr-3 text-[10.5px] focus:outline-none font-mono" />
              {matches.length > 0 && (
                <div className="absolute z-20 mt-1 w-full bg-lo-deep border border-lo-gray/50 rounded-lg overflow-hidden">
                  {matches.map(c => (
                    <button key={c.id} onClick={() => { toggleCompare(c.id); setCompareQuery(''); }} className="block w-full text-left px-3 py-1.5 text-[10.5px] hover:bg-white/5 cursor-pointer">{c.name}</button>
                  ))}
                </div>
              )}
            </div>
            {compareIds.length > 0 && <p className="text-[10px] font-mono text-lo-silver">Seleccionados: {compareIds.map(id => champOf(id)?.name || id).join(' · ')} (mínimo 2)</p>}
            {comparison && comparison.compared.length > 0 && (
              <div className="space-y-1 text-[10.5px]">
                <p className="text-lo-gold font-bold">{comparison.verdict}</p>
                {comparison.differences.map((d, i) => <p key={i} className="text-white/80">• {d}</p>)}
              </div>
            )}
          </div>

          <p className="text-[9.5px] font-mono text-lo-silver/80 leading-snug">
            {report.coverage.summary} Cobertura de búsqueda {report.coverage.coveragePct}% · {report.coverage.elapsedMs} ms · local, sin red.
          </p>
          {report.warnings.length > 0 && <p className="text-[10px] text-amber-300">{report.warnings.join(' ')}</p>}
        </>
      )}
      <InteractionsPanel draft={draft} perspective={report?.turn?.side ?? forcedTurn?.side ?? draft.playerSide} />
    </div>
  );
}
