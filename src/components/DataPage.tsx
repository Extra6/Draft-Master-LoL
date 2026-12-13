import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { BacktestHistoryPanel } from './BacktestHistoryPanel';
import { ladderSummary, ddragonToSeasonPatch, ladderPatchBehind } from '../utils/ladderMeta';
import { nextLadderRefresh, splitDuration } from '../ladder/schedule';
import { getLatestVersion } from '../services/lolService';
import { useTranslation } from '../i18n';

/** Pantalla "Sobre los datos": qué evidencia real alimenta al motor y cuánto acierta (antes vivía en el menú emergente). */
export default function DataPage({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div data-testid="data-page" className="flex-1 min-h-0 overflow-y-auto bg-lo-deep text-lo-beige">
      <div className="max-w-4xl mx-auto p-4 lg:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <button type="button" data-testid="data-back" onClick={onClose} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/15 text-xs text-lo-silver hover:text-lo-gold cursor-pointer"><ArrowLeft className="w-3.5 h-3.5" />{t('lm.back')}</button>
          <div><h1 className="text-xl font-bold text-lo-gold">{t('hub.data')}</h1><p className="text-xs text-lo-silver">{t('data.sub')}</p></div>
        </div>
        <div className="space-y-3" data-testid="hub-data"><LadderEvidenceInfo /><BacktestHistoryPanel /></div>
      </div>
    </div>
  );
}

/** Qué datos reales de ladder alimentan al motor: parche, tamaño de muestra, fechas y antigüedad. */
function LadderEvidenceInfo() {
  const { t, locale } = useTranslation();
  const s = ladderSummary();
  const [gamePatch, setGamePatch] = React.useState<string | null>(null);
  React.useEffect(() => {
    let alive = true;
    getLatestVersion().then((v) => { if (alive) setGamePatch(ddragonToSeasonPatch(v)); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const id = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(id); }, []);
  if (!s) return (
    <div data-testid="ladder-evidence" className="pt-2 border-t border-white/10 text-[10px] text-lo-silver/75">{t("modals.ladder.noData")}</div>
  );
  const multi = Object.keys(s.patches).length > 1;
  return (
    <div data-testid="ladder-evidence" className="pt-2 border-t border-white/10 text-[10px] leading-relaxed text-lo-silver/75">
      <div className="uppercase tracking-widest text-[9px] text-lo-silver/75 mb-1">{t("modals.ladder.title")}</div>
      <div className="text-lo-beige/90">{s.tier} · {multi ? t('modals.ladder.patchRange', { from: s.oldestPatch ?? '—', to: s.newestPatch ?? '—' }) : t('modals.ladder.patch', { patch: s.mainPatch ?? '—' })}</div>
      {multi && <div data-testid="ladder-patches">{Object.entries(s.patches).sort((a, b) => b[0].localeCompare(a[0], undefined, { numeric: true })).map(([p, n]) => `${p}: ${n.toLocaleString(locale === 'en' ? 'en-US' : 'es-AR')}`).join(' · ')}</div>}
      <div>{t('modals.ladder.games', { n: s.games.toLocaleString(locale === 'en' ? 'en-US' : 'es-AR') })} · {s.regions.replace(/\+/g, ', ')}</div>
      {s.dateRange && <div>{s.dateRange[0]} → {s.dateRange[1]}{s.ageDays != null ? ' · ' + t('modals.ladder.agoDays', { n: s.ageDays }) : ''}</div>}
      <div data-testid="ladder-last-update" className="text-lo-beige/80">{s.generatedAt || s.refDate ? t('modals.ladder.lastUpdate', { date: (s.generatedAt ?? s.refDate ?? '').slice(0, 10) }) : null}{s.added !== null ? ' · ' + t('modals.ladder.added', { n: s.added.toLocaleString(locale === 'en' ? 'en-US' : 'es-AR') }) : ''}</div>
      <div data-testid="ladder-next-update">{(() => { const c = splitDuration(nextLadderRefresh(now) - now); return t('modals.ladder.nextUpdate', { d: c.d, h: c.h, m: c.m }); })()}</div>
      <div data-testid="ladder-master-status" className={s.masterVerified ? 'text-emerald-300/90' : 'text-amber-300/90'}>{s.masterVerified ? (s.masterMinPlayers != null && s.masterMinPlayers < 10 ? t('modals.ladder.masterMajority', { n: s.masterMinPlayers }) : t('modals.ladder.masterAll')) : t('modals.ladder.masterUnverified')}</div>
      <div data-testid="ladder-calibration-note" className="mt-1 text-lo-silver/75">{t("modals.ladder.calibration")}</div>
      {s.stale && <div className="text-amber-300/90">{t("modals.ladder.stale")}</div>}
      {ladderPatchBehind(s.newestPatch, gamePatch) && <div data-testid="ladder-patch-behind" className="text-amber-300/90">{t("modals.ladder.patchBehind", { ladder: s.newestPatch ?? "—", current: gamePatch ?? "—" })}</div>}
    </div>
  );
}
