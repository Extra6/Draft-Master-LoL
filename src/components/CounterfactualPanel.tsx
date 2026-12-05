/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Análisis contrafactual de un turno pasado: reconstruye el tablero sin información
 * futura y compara la decisión real con la mejor del motor desde ese mismo estado.
 */
import React, { useEffect, useState } from 'react';
import { GitCompare, Loader2 } from 'lucide-react';
import { useTranslation, type TranslationKey } from '../i18n';
import { Champion, DraftState } from '../types';
import { CounterfactualReport, analyzeCounterfactual } from '../engines/decision';

const VERDICT: Record<CounterfactualReport['verdict'], { key: TranslationKey; cls: string }> = {
  DECISION_OPTIMA: { key: 'labs.cf.verdict.DECISION_OPTIMA', cls: 'text-emerald-300' },
  EQUIVALENTE: { key: 'labs.cf.verdict.EQUIVALENTE', cls: 'text-cyan-300' },
  MEJORABLE: { key: 'labs.cf.verdict.MEJORABLE', cls: 'text-amber-300' },
  COSTOSA: { key: 'labs.cf.verdict.COSTOSA', cls: 'text-rose-300' },
  NO_EVALUABLE: { key: 'labs.cf.verdict.NO_EVALUABLE', cls: 'text-lo-silver' },
};

export default function CounterfactualPanel({ draft, turnIndex, champions }: { draft: DraftState; turnIndex: number; champions: Champion[] }) {
  const { t } = useTranslation();
  const [rep, setRep] = useState<CounterfactualReport | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setRep(null), [turnIndex]);

  const run = () => {
    setBusy(true);
    setTimeout(() => {
      try { setRep(analyzeCounterfactual(draft, turnIndex, champions, { preset: 'PROFUNDO' })); }
      finally { setBusy(false); }
    }, 20);
  };

  return (
    <div className="bg-white/[0.03] border border-lo-gold/20 rounded-2xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <GitCompare className="w-4 h-4 text-lo-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-lo-gold">{t('labs.cf.title')}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <button onClick={run} disabled={busy} className="text-[9px] uppercase font-bold px-2.5 py-1 rounded border border-lo-gold/50 text-lo-gold hover:bg-lo-gold/10 cursor-pointer disabled:opacity-50 flex items-center gap-1">
            {busy && <Loader2 className="w-3 h-3 animate-spin" />} {t('labs.cf.analyze')}
          </button>
        </div>
      </div>
      {rep && (
        <div className="space-y-1.5 text-[11px] text-white/85">
          <p className={`font-bold ${VERDICT[rep.verdict].cls}`}>
            {t(VERDICT[rep.verdict].key)}
            {rep.engineBest && rep.actual && ` · ${t('labs.cf.actualVsEngine', { actual: rep.actual.championName, engine: rep.engineBest.championName, gap: rep.valueGap.toFixed(1) })}`}
          </p>
          {([
            [t('labs.cf.changed'), rep.whatWouldHaveChanged],
            [t('labs.cf.lost'), rep.opportunitiesLost],
            [t('labs.cf.threats'), rep.threatsRivalCanUse],
            [t('labs.cf.options'), rep.optionsLeftOpen],
            [t('labs.cf.future'), rep.futureDecisionsImproved],
            [t('labs.cf.win'), rep.winConditionShifts],
          ] as [string, string[]][]).filter(([, l]) => l.length).map(([title, l]) => (
            <div key={title}>
              <p className="text-[10px] uppercase font-bold text-lo-silver">{title}</p>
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
