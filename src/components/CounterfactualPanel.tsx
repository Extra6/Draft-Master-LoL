/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Análisis contrafactual de un turno pasado: reconstruye el tablero sin información
 * futura y compara la decisión real con la mejor del motor desde ese mismo estado.
 */
import React, { useEffect, useState } from 'react';
import { GitCompare, Loader2 } from 'lucide-react';
import { Champion, DraftState } from '../types';
import { CounterfactualReport, SearchPresetId, analyzeCounterfactual } from '../engines/decision';

const VERDICT: Record<CounterfactualReport['verdict'], { text: string; cls: string }> = {
  DECISION_OPTIMA: { text: 'Decisión óptima', cls: 'text-emerald-300' },
  EQUIVALENTE: { text: 'Equivalente a la mejor', cls: 'text-cyan-300' },
  MEJORABLE: { text: 'Mejorable', cls: 'text-amber-300' },
  COSTOSA: { text: 'Costosa', cls: 'text-rose-300' },
  NO_EVALUABLE: { text: 'No evaluable', cls: 'text-lo-silver' },
};

const DEPTH_PRESETS: { id: SearchPresetId; label: string }[] = [
  { id: 'RAPIDO', label: 'Rápido' },
  { id: 'EQUILIBRADO', label: 'Equilibrado' },
  { id: 'PROFUNDO', label: 'Profundo' },
];

export default function CounterfactualPanel({ draft, turnIndex, champions }: { draft: DraftState; turnIndex: number; champions: Champion[] }) {
  const [rep, setRep] = useState<CounterfactualReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [preset, setPreset] = useState<SearchPresetId>('EQUILIBRADO');
  useEffect(() => setRep(null), [turnIndex]);

  const run = () => {
    setBusy(true);
    setTimeout(() => {
      try { setRep(analyzeCounterfactual(draft, turnIndex, champions, { preset })); }
      finally { setBusy(false); }
    }, 20);
  };

  return (
    <div className="bg-white/[0.03] border border-lo-gold/20 rounded-2xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <GitCompare className="w-4 h-4 text-lo-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-lo-gold">Análisis contrafactual del turno</span>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex items-center rounded border border-white/10 overflow-hidden">
            {DEPTH_PRESETS.map(p => (
              <button
                key={p.id}
                type="button"
                disabled={busy}
                onClick={() => setPreset(p.id)}
                className={`text-[9px] px-1.5 py-0.5 font-mono cursor-pointer transition-colors ${
                  preset === p.id ? 'bg-lo-gold/25 text-lo-gold font-bold' : 'text-lo-silver hover:text-white hover:bg-white/5'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button onClick={run} disabled={busy} className="text-[9px] uppercase font-bold px-2.5 py-1 rounded border border-lo-gold/50 text-lo-gold hover:bg-lo-gold/10 cursor-pointer disabled:opacity-50 flex items-center gap-1">
            {busy && <Loader2 className="w-3 h-3 animate-spin" />} Analizar
          </button>
        </div>
      </div>
      {rep && (
        <div className="space-y-1.5 text-[11px] text-white/85">
          <p className={`font-bold ${VERDICT[rep.verdict].cls}`}>
            {VERDICT[rep.verdict].text}
            {rep.engineBest && rep.actual && ` · real ${rep.actual.championName} vs motor ${rep.engineBest.championName} (diferencia ${rep.valueGap.toFixed(1)})`}
          </p>
          {([
            ['Qué habría cambiado', rep.whatWouldHaveChanged],
            ['Oportunidades perdidas', rep.opportunitiesLost],
            ['Amenazas que puede usar el rival', rep.threatsRivalCanUse],
            ['Opciones que quedaron disponibles', rep.optionsLeftOpen],
            ['Decisiones futuras', rep.futureDecisionsImproved],
            ['Condiciones de victoria', rep.winConditionShifts],
          ] as [string, string[]][]).filter(([, l]) => l.length).map(([t, l]) => (
            <div key={t}>
              <p className="text-[10px] uppercase font-bold text-lo-silver">{t}</p>
              {l.map((x, i) => <p key={i}>• {x}</p>)}
            </div>
          ))}
          {rep.coverage && <p className="text-[9.5px] font-mono text-lo-silver/80">{rep.coverage.summary}</p>}
          <p className="text-[9.5px] text-lo-silver/70">{rep.informationNote}</p>
        </div>
      )}
    </div>
  );
}
