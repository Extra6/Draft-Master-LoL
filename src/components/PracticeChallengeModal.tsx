import React, { useMemo, useRef, useState } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import { sortChamps, CHAMP_SORT_KEYS, type ChampSortKey } from '../utils/championListSort';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { X, Dumbbell } from 'lucide-react';
import type { Champion } from '../types';
import drafts from '../data/ladderDrafts.json';
import type { CompactDraft } from '../ladder/aggregate';
import { loadAttempts, recordAttempt, clearAttempts, summarize, type PracticeAttempt } from '../utils/practiceProgress';
import { buildChallenge, gradeChoice, scoreChoices, ROLES, type Challenge } from '../utils/practiceChallenge';
import { ladderRole } from '../utils/ladderMeta';

const DATA = (drafts as unknown as { drafts: CompactDraft[] }).drafts;
const ROLE_KEYS: Record<string, string> = { TOP: 'modals.practice.role.TOP', JUNGLE: 'modals.practice.role.JUNGLE', MID: 'modals.practice.role.MID', ADC: 'modals.practice.role.ADC', SUPPORT: 'modals.practice.role.SUPPORT' };

interface Props { isOpen: boolean; onClose: () => void; champions: Champion[] }

const PracticeChallengeModal: React.FC<Props> = ({ isOpen, onClose, champions }) => {
  const { t } = useTranslation();
  const roleName = (r: string) => t(ROLE_KEYS[r] as never);
  const [seed, setSeed] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [optSort, setOptSort] = useState<ChampSortKey>('ALPHA');
  const [attempts, setAttempts] = useState<PracticeAttempt[]>(() => loadAttempts());
  const stats = useMemo(() => summarize(attempts), [attempts]);
  const name = (id: string | null) => (id ? champions.find((c) => c.id === id)?.name ?? id : '—');

  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
  });

  const challenge: Challenge | null = useMemo(() => {
    if (!DATA.length) return null;
    return buildChallenge(DATA[Math.floor(Math.random() * DATA.length)]);
  }, [seed]);
  const scored = useMemo(() => (challenge && picked ? scoreChoices(challenge, champions) : []), [challenge, picked, champions]);
  const grade = challenge && picked ? gradeChoice(challenge, picked, scored) : null;
  if (!isOpen) return null;

  const taken = new Set(challenge ? [...challenge.draft.bluePicks, ...challenge.draft.redPicks].map((s) => s.championId) : []);
  const options = sortChamps(champions.filter((c) => !taken.has(c.id) && c.name.toLowerCase().includes(q.toLowerCase())), optSort, optSort !== 'ALPHA', null).slice(0, 24);
  const pick = (id: string) => {
    setPicked(id);
    if (!challenge) return;
    const sc = scoreChoices(challenge, champions); const g = gradeChoice(challenge, id, sc);
    setAttempts(recordAttempt({ t: Date.now(), rank: g.yourRank, total: g.total, matchedReal: g.matchedReal, realRank: g.realRank }));
  };
  const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)}%`);
  const next = () => { setPicked(null); setQ(''); setSeed((s) => s + 1); };

  const Side = ({ title, color, slots }: { title: string; color: string; slots: { role: string | null; championId: string | null }[] }) => (
    <div className="flex-1 min-w-[180px]">
      <div className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${color}`}>{title}</div>
      {ROLES.map((r) => {
        const s = slots.find((x) => x.role === r);
        const hidden = !s?.championId;
        return (
          <div key={r} className={`flex justify-between px-3 py-2 mb-1 rounded-lg border ${hidden ? 'border-lo-gold/60 bg-lo-gold/10' : 'border-white/10 bg-white/[0.03]'}`}>
            <span className="text-[10px] uppercase tracking-widest text-lo-silver">{roleName(r)}</span>
            <span className="text-sm font-semibold">{hidden ? (picked ? name(picked) : t('modals.practice.unknownPick')) : name(s!.championId)}</span>
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/70 flex items-center justify-center p-4"
      data-testid="practice-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t('modals.practice.ariaLabel')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={modalRef} tabIndex={-1} className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-lo-gold/30 bg-[#0a1220] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-lo-gold"><Dumbbell className="w-4 h-4" /> {t('modals.practice.title')}</h3>
          <button type="button" onClick={onClose} aria-label={t('common.close')}><X className="w-5 h-5 text-lo-silver" /></button>
        </div>
        {!challenge ? (
          <p className="text-sm text-lo-silver">{t('modals.practice.noDrafts')}</p>
        ) : (
          <>
            <p className="text-sm text-lo-beige/90 mb-4">
              {t('modals.practice.prompt', { team: challenge.side === 'BLUE' ? t('modals.practice.teamBlue') : t('modals.practice.teamRed'), role: roleName(challenge.role) })}
            </p>
            {stats.attempts > 0 && (
              <div data-testid="practice-progress" className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-lo-silver">
                <span><b className="text-lo-beige">{stats.attempts}</b> {t('modals.practice.challenges')}</span>
                <span>{t('modals.practice.avgPercentile')} <b className="text-lo-beige">{pct(stats.avgPercentile)}</b></span>
                <span>{t('modals.practice.top10')} <b className="text-lo-beige">{pct(stats.top10Rate)}</b></span>
                <span>{t('modals.practice.matchedReal')} <b className="text-lo-beige">{pct(stats.matchedRate)}</b></span>
                {stats.trend != null && <span>{t('modals.practice.trend')} <b className={stats.trend >= 0 ? 'text-emerald-300' : 'text-amber-300'}>{stats.trend >= 0 ? '+' : ''}{Math.round(stats.trend * 100)} {t('modals.practice.pts')}</b></span>}
                <button type="button" onClick={() => { clearAttempts(); setAttempts([]); }} className="ml-auto text-lo-silver/75 hover:text-lo-gold" data-testid="practice-reset">{t('modals.practice.restart')}</button>
              </div>
            )}
            <div className="flex flex-wrap gap-4 mb-5">
              <Side title={t('modals.practice.sideBlue')} color="text-sky-400" slots={challenge.draft.bluePicks} />
              <Side title={t('modals.practice.sideRed')} color="text-rose-400" slots={challenge.draft.redPicks} />
            </div>
            {!grade ? (
              <>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('modals.practice.searchChampion')} className="w-full mb-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm" />
                <select data-testid="practice-sort" value={optSort} onChange={(e) => setOptSort(e.target.value as ChampSortKey)} aria-label={t('board.sortBy')} className="w-full mb-3 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs">
                  {CHAMP_SORT_KEYS.map((k) => <option key={k} value={k}>{t(`board.sort.${k}` as TranslationKey)}</option>)}
                </select>
                <div className="flex flex-wrap gap-2">
                  {options.map((c) => (
                    <button key={c.id} onClick={() => pick(c.id)} data-testid={`practice-pick-${c.id}`} className="px-3 py-1.5 rounded-lg text-xs border border-white/10 hover:border-lo-gold/60 bg-white/[0.03]">{c.name}</button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-3 text-sm" data-testid="practice-result">
                <p>{t(grade.matchedReal ? 'modals.practice.result.choseMatched' : 'modals.practice.result.chose', { picked: name(picked), real: name(challenge.hiddenId) })}</p>
                <p>{t('modals.practice.result.rank', { rank: grade.yourRank, total: grade.total, value: grade.yourValue.toFixed(1) })}
                  {grade.realRank ? t('modals.practice.result.realRank', { rank: grade.realRank, value: grade.realValue?.toFixed(1) ?? '' }) : null}</p>
                <p>{t('modals.practice.result.best', { list: grade.top.map((x) => `${name(x.id)} (${x.value.toFixed(1)})`).join(', ') })}</p>
                {(() => {
                  const pickLr = picked ? ladderRole(picked, challenge.role) : null;
                  const realLr = ladderRole(challenge.hiddenId, challenge.role);
                  if (!pickLr && !realLr) return null;
                  return (
                    <div data-testid="practice-empirical-wr" className="flex flex-wrap gap-2 text-[11px] font-mono tabular-nums">
                      {pickLr && (
                        <span className="px-2 py-0.5 rounded border border-white/15 bg-white/5 text-lo-beige">
                          {name(picked)}: {t('modals.decision.empiricalWr', { wr: (pickLr.winRate * 100).toFixed(1), n: Math.round(pickLr.games) })}
                        </span>
                      )}
                      {realLr && !grade.matchedReal && (
                        <span className="px-2 py-0.5 rounded border border-white/15 bg-white/5 text-lo-silver">
                          {name(challenge.hiddenId)}: {t('modals.decision.empiricalWr', { wr: (realLr.winRate * 100).toFixed(1), n: Math.round(realLr.games) })}
                        </span>
                      )}
                    </div>
                  );
                })()}
                <p className="text-lo-silver">{t(grade.pickedIsWinner ? 'modals.practice.result.won' : 'modals.practice.result.lost')}</p>
                <button onClick={next} className="settings-action" data-testid="practice-next">{t('modals.practice.next')}</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
export default PracticeChallengeModal;
