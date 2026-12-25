import { useTranslation } from '../i18n';
import {
  estimateEmpiricalWinProbabilityWithConfidence,
  estimateWinProbabilityWithConfidence,
  type ProbSlot,
  type WinProbEstimate,
} from '../engines/winProbability';
import { btTeamWinProbability } from '../utils/btArtifact';

const clampPct = (v: number): number => {
  if (!Number.isFinite(v)) return 50;
  return Math.min(100, Math.max(0, Math.round(v)));
};

export interface OverlayWinProbProps {
  allies: ProbSlot[];
  enemies: ProbSlot[];
  patchGames?: number | null;
  /** Permite inyectar una estimación en pruebas de render sin recalcular el motor. */
  estimateOverride?: WinProbEstimate | null;
}

function resolveWinProbEstimate(allies: ProbSlot[], enemies: ProbSlot[], patchGames: number | null): WinProbEstimate | null {
  const bt = btTeamWinProbability(allies, enemies);
  if (bt) {
    const reasons: WinProbEstimate['reasons'] = [];
    const filled = allies.filter((s) => s.championId).length + enemies.filter((s) => s.championId).length;
    if (filled < 10) reasons.push('incomplete_draft');
    if (typeof patchGames === 'number' && patchGames < 500) reasons.push('low_patch_data');
    if (Math.abs(bt.probability - 0.5) < 0.03) reasons.push('small_edge');
    const confidence: WinProbEstimate['confidence'] = reasons.length > 0 ? 'LOW' : 'MEDIUM';
    const half = confidence === 'LOW' ? 0.04 : 0.025;
    return {
      probability: bt.probability,
      confidence,
      range: [Math.max(0, bt.probability - half), Math.min(1, bt.probability + half)],
      reasons,
    };
  }
  const emp = estimateEmpiricalWinProbabilityWithConfidence(allies, enemies, { patchGames });
  if (emp && Number.isFinite(emp.probability)) return emp;
  return estimateWinProbabilityWithConfidence(allies, enemies, { patchGames });
}

/**
 * Tarjeta honesta de probabilidad estimada del draft (solo presentación; no modifica puntajes).
 * - Con <6 picks conocidos muestra "Draft incompleto" en lugar de un porcentaje puntual.
 * - Cuando confidence === 'LOW', siempre muestra el rango de incertidumbre.
 * - Muestra siempre un indicador discreto "orientativo" con tooltip sobre el rendimiento histórico.
 */
export function OverlayWinProbCard({ allies, enemies, patchGames = null, estimateOverride }: OverlayWinProbProps) {
  const { t } = useTranslation();
  const knownCount =
    allies.filter((s) => Boolean(s?.championId)).length +
    enemies.filter((s) => Boolean(s?.championId)).length;

  const indicativeBadge = (
    <span
      data-testid="overlay-winprob-indicative"
      className="px-1 py-px rounded border border-white/15 text-[9px] text-lo-silver/80 cursor-help shrink-0"
      title={t('ovl.winprob.indicativeTip')}
    >
      {t('ovl.winprob.indicative')}
    </span>
  );

  if (knownCount < 6) {
    return (
      <div data-testid="overlay-winprob" data-state="incomplete" className="rounded border border-white/10 bg-white/5 px-2 py-1.5 mb-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase text-lo-silver/80">{t('ovl.winprob.label')}</span>
          <div className="flex items-center gap-1.5">
            {indicativeBadge}
            <span data-testid="overlay-winprob-incomplete" className="font-semibold text-[11px] text-lo-silver">
              {t('ovl.winprob.incomplete')}
            </span>
          </div>
        </div>
        <div className="text-[10px] text-lo-silver/70 leading-snug">{t('ovl.winprob.incompleteNote')}</div>
      </div>
    );
  }

  const est =
    estimateOverride !== undefined
      ? estimateOverride
      : resolveWinProbEstimate(allies, enemies, patchGames);
  if (!est || !Number.isFinite(est.probability)) {
    return (
      <div data-testid="overlay-winprob" data-state="incomplete" className="rounded border border-white/10 bg-white/5 px-2 py-1.5 mb-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase text-lo-silver/80">{t('ovl.winprob.label')}</span>
          <div className="flex items-center gap-1.5">
            {indicativeBadge}
            <span data-testid="overlay-winprob-incomplete" className="font-semibold text-[11px] text-lo-silver">
              {t('ovl.winprob.incomplete')}
            </span>
          </div>
        </div>
        <div className="text-[10px] text-lo-silver/70 leading-snug">{t('ovl.winprob.incompleteNote')}</div>
      </div>
    );
  }

  const pct = clampPct(est.probability * 100);
  const rawLo = clampPct(est.range[0] * 100);
  const rawHi = clampPct(est.range[1] * 100);
  const lo = Math.min(rawLo, rawHi);
  const hi = Math.max(rawLo, rawHi);
  const showRange = est.confidence === 'LOW';

  return (
    <div data-testid="overlay-winprob" data-state={showRange ? 'range' : 'point'} className="rounded border border-white/10 bg-white/5 px-2 py-1.5 mb-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase text-lo-silver/80">{t('ovl.winprob.label')}</span>
        <div className="flex items-center gap-1.5">
          {indicativeBadge}
          <span
            data-testid="overlay-winprob-value"
            className={`font-bold text-sm tabular-nums ${pct > 50 ? 'text-emerald-300' : pct < 50 ? 'text-amber-300' : 'text-lo-beige'}`}
          >
            {showRange ? t('ovl.winprob.range', { lo, hi }) : `${pct} %`}
          </span>
        </div>
      </div>
      {est.confidence === 'LOW' && (
        <div data-testid="overlay-winprob-lowconf" className="text-[9px] text-amber-300/90">{t('ovl.winprob.lowConf')}</div>
      )}
      <div className="text-[10px] text-lo-silver/70 leading-snug">{t('ovl.winprob.note')}</div>
    </div>
  );
}
