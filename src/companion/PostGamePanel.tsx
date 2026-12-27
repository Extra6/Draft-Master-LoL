import { useMemo, useState } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import type { Champion, Role } from '../types';
import type { PlayerProfile } from './playerProfile';
import {
  analyzePostGame,
  type GamePhaseId,
  type PhaseVerdict,
  type PostGameAnalysis,
  type PostGameMatchInput,
} from './postGame';

import { SafeImg } from './SafeImg';
import { roleLabel } from './overlayHelpers';
import { CARD_CLASS, SectionTitle } from './ui';

type PostGameTab = 'SUMMARY' | 'PHASES' | 'DEATHS' | 'PATTERNS';

const PHASE_KEY: Record<GamePhaseId, TranslationKey> = {
  EARLY: 'overlay.post.phase.EARLY',
  MID: 'overlay.post.phase.MID',
  LATE: 'overlay.post.phase.LATE',
};

const VERDICT_KEY: Record<PhaseVerdict, TranslationKey> = {
  STRONG: 'overlay.post.verdict.STRONG',
  EVEN: 'overlay.post.verdict.EVEN',
  BEHIND: 'overlay.post.verdict.BEHIND',
  UNAVAILABLE: 'overlay.post.verdict.UNAVAILABLE',
};

const VERDICT_COLOR: Record<PhaseVerdict, string> = {
  STRONG: 'text-emerald-300',
  EVEN: 'text-lo-silver',
  BEHIND: 'text-amber-300',
  UNAVAILABLE: 'text-lo-silver/80',
};

function signed(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '—';
  const r = Math.round(n);
  return r >= 0 ? `+${r.toLocaleString('en-US')}` : `${r.toLocaleString('en-US')}`;
}

export default function PostGamePanel({
  match,
  profile,
  champions,
  recentAnalyses = [],
  demo = false,
  onDismiss,
}: {
  match: PostGameMatchInput;
  profile: PlayerProfile;
  champions: Champion[];
  recentAnalyses?: Array<Omit<PostGameAnalysis, 'recurringPatterns'>>;
  demo?: boolean;
  onDismiss?: () => void;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<PostGameTab>('SUMMARY');

  const analysis = useMemo(
    () => analyzePostGame(match, { recentGames: profile.recent, recentAnalyses }),
    [match, profile.recent, recentAnalyses],
  );

  const byId = useMemo(() => new Map(champions.map((c) => [c.id.toLowerCase(), c])), [champions]);
  const myChamp = analysis.me.championId ? byId.get(analysis.me.championId.toLowerCase()) : undefined;
  const oppChamp = analysis.opponent?.championId ? byId.get(analysis.opponent.championId.toLowerCase()) : undefined;

  const tabs: Array<{ id: PostGameTab; label: string }> = [
    { id: 'SUMMARY', label: t('overlay.post.tab.summary') },
    { id: 'PHASES', label: t('overlay.post.tab.phases') },
    { id: 'DEATHS', label: t('overlay.post.tab.deaths') },
    { id: 'PATTERNS', label: t('overlay.post.tab.patterns') },
  ];

  return (
    <div data-testid="overlay-postgame" className="mx-auto w-full max-w-3xl space-y-3 tabular-nums">
      {/* Cabecera limpia de la partida */}
      <div className={`${CARD_CLASS} flex items-start justify-between gap-3`}>
        <div className="flex items-center gap-2.5 min-w-0">
          {myChamp ? (
            <SafeImg
              src={myChamp.image}
              alt={myChamp.name}
              width={34}
              height={34}
              referrerPolicy="no-referrer"
              className="rounded border border-white/20 shrink-0"
            />
          ) : (
            <div className="w-[34px] h-[34px] rounded bg-white/10 border border-white/15 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-lo-silver">
              <span>{t('overlay.post.title')}</span>
              {demo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">{t('overlay.scout.demo')}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-lo-beige truncate">
              <span>{myChamp?.name ?? analysis.me.championId ?? '—'}</span>
              {analysis.me.role && (
                <>
                  <span aria-hidden="true" className="text-lo-silver">·</span>
                  <span className="text-lo-silver font-normal">{roleLabel(analysis.me.role, t, 'title')}</span>
                </>
              )}
              <span aria-hidden="true" className="text-lo-silver">·</span>
              <span className={analysis.win ? 'text-emerald-300' : 'text-lo-red'}>
                {analysis.win ? t('overlay.post.win') : t('overlay.post.loss')}
              </span>
            </div>
            <div className="text-[11px] text-lo-silver">
              <span>
                {analysis.me.kills}/{analysis.me.deaths}/{analysis.me.assists} ({analysis.me.kda} KDA)
              </span>
              <span aria-hidden="true"> · </span>
              <span>{analysis.durationLabel}</span>
              {analysis.opponent && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>vs {oppChamp?.name ?? analysis.opponent.championId ?? '—'}</span>
                </>
              )}
            </div>
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            data-testid="postgame-dismiss"
            onClick={onDismiss}
            className="px-2 py-1 rounded border border-white/15 text-[11px] text-lo-silver hover:text-lo-beige whitespace-nowrap shrink-0"
          >
            {t('overlay.post.close')}
          </button>
        )}
      </div>

      {/* Selector de vista */}
      <div
        role="tablist"
        aria-label={t('overlay.post.title')}
        data-testid="postgame-tabs"
        className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10"
      >
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`postgame-tab-${item.id.toLowerCase()}`}
              onClick={() => setTab(item.id)}
              className={`px-2 py-2 text-[12px] font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-lo-gold text-[#14131f]'
                  : 'text-lo-silver hover:text-lo-beige'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {!analysis.hasTimeline && (
        <div className="text-[11px] text-amber-300/90 py-1.5 px-2.5 rounded border border-white/10 bg-white/[0.03]">
          {t('overlay.post.noTimeline')}
        </div>
      )}

      {/* TAB 1: RESUMEN DE MAYOR IMPACTO */}
      {tab === 'SUMMARY' && (
        <div className="space-y-3">
          <div data-testid="postgame-kpis" className="grid grid-cols-4 gap-2">
            {([
              [t('overlay.post.lane14'), signed(analysis.laning.goldDiffAt14), analysis.laning.goldDiffAt14 == null ? 'text-lo-beige' : analysis.laning.goldDiffAt14 >= 150 ? 'text-emerald-300' : analysis.laning.goldDiffAt14 <= -150 ? 'text-rose-300' : 'text-lo-beige'],
              [t('overlay.post.damage'), `${analysis.fundamentals.damageSharePct}%`, 'text-lo-beige'],
              [t('overlay.post.farm'), `${analysis.fundamentals.csPerMin}/m`, 'text-lo-beige'],
              [t('overlay.post.vision'), `${analysis.fundamentals.visionPerMin}/m`, 'text-lo-beige'],
            ] as const).map(([label, value, tone]) => (
              <div key={label} className="rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2">
                <div className="text-[9.5px] font-semibold uppercase tracking-wider text-lo-silver truncate">{label}</div>
                <div className={`text-[17px] font-bold leading-tight ${tone}`}>{value}</div>
              </div>
            ))}
          </div>
          <div data-testid="postgame-focus" className="rounded-2xl border border-lo-gold/35 bg-lo-gold/[0.07] p-3.5 space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-lo-goldtext">{t('overlay.post.focus')}</div>
            {analysis.topActionablePriority.slice(0, 1).map((p) => (
              <div key={p.id} className="space-y-1">
                <div className="text-[14px] font-bold text-lo-beige">{p.title}</div>
                <p className="text-[12px] text-lo-silver leading-relaxed">{p.nextGameAction}</p>
              </div>
            ))}
          </div>

          <div data-testid="postgame-mistakes" className={`${CARD_CLASS} !p-3.5 space-y-2 border-l-2 border-l-rose-400/60`}>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-rose-300">{t('overlay.post.mistakes')}</div>
            {analysis.keyMistakes.length === 0 ? (
              <div className="text-[11px] text-lo-silver">{t('overlay.post.noMistakes')}</div>
            ) : (
              <ul className="space-y-2">
                {analysis.keyMistakes.map((m) => (
                  <li key={m.id} className="text-[12px] leading-snug">
                    <div className="font-semibold text-lo-beige">{m.title}</div>
                    <div className="text-lo-silver">{m.detail}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div data-testid="postgame-strengths" className={`${CARD_CLASS} !p-3.5 space-y-2 border-l-2 border-l-emerald-400/60`}>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-300">{t('overlay.post.strengths')}</div>
            {analysis.keyStrengths.length === 0 ? (
              <div className="text-[11px] text-lo-silver">{t('overlay.post.noStrengths')}</div>
            ) : (
              <ul className="space-y-2">
                {analysis.keyStrengths.map((s) => (
                  <li key={s.id} className="text-[12px] leading-snug">
                    <div className="font-semibold text-lo-beige">{s.title}</div>
                    <div className="text-lo-silver">{s.detail}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>

        </div>
      )}

      {/* TAB 2: FASES, ORO, LÍNEA Y OBJETIVOS */}
      {tab === 'PHASES' && (
        <div className="space-y-3">
          <div data-testid="postgame-phases" className="space-y-1.5">
            <div className="text-[11px] font-semibold text-lo-beige">{t('overlay.post.phasesTitle')}</div>
            <div className="divide-y divide-white/10 border border-white/10 rounded-lg">
              {analysis.phases.map((p) => (
                <div key={p.phase} className="px-2.5 py-2 flex items-start justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-lo-beige">
                      {t(PHASE_KEY[p.phase])} <span className="text-lo-silver font-normal">({p.windowLabel})</span>
                    </div>
                    <div className="text-lo-silver leading-snug">{p.summary}</div>
                  </div>
                  <span className={`font-semibold whitespace-nowrap shrink-0 ${VERDICT_COLOR[p.verdict]}`}>
                    {t(VERDICT_KEY[p.verdict])}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div data-testid="postgame-gold" className="space-y-1.5 pt-2 border-t border-white/10">
            <div className="text-[11px] font-semibold text-lo-beige">{t('overlay.post.goldTitle')}</div>
            <p className="text-[11px] text-lo-silver leading-snug">{analysis.gold.summary}</p>
            <div className="border border-white/10 rounded-lg overflow-hidden">
              <table className="w-full text-[11px]">
                <thead className="bg-white/[0.04] text-lo-silver">
                  <tr>
                    <th className="text-left font-medium px-2.5 py-1.5">Min</th>
                    <th className="text-right font-medium px-2.5 py-1.5">{t('overlay.post.goldLane')}</th>
                    <th className="text-right font-medium px-2.5 py-1.5">{t('overlay.post.goldTeam')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {analysis.gold.checkpoints.map((cp) => (
                    <tr key={cp.label}>
                      <td className="px-2.5 py-1.5 text-lo-beige">{cp.label}</td>
                      <td className={`px-2.5 py-1.5 text-right ${cp.laneDiff === null ? 'text-lo-silver' : cp.laneDiff >= 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {signed(cp.laneDiff)}
                      </td>
                      <td className={`px-2.5 py-1.5 text-right ${cp.teamDiff >= 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {signed(cp.teamDiff)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-1 pt-2 border-t border-white/10 text-[11px]">
            <div className="font-semibold text-lo-beige">{t('overlay.post.objectivesTitle')}</div>
            <div className="text-lo-silver leading-snug">{analysis.objectives.summary}</div>
            <div className="text-lo-silver leading-snug">{analysis.laning.summary}</div>
          </div>

          <div className="space-y-1 pt-2 border-t border-white/10 text-[11px]">
            <div className="font-semibold text-lo-beige">{t('overlay.post.fundamentalsTitle')}</div>
            <div className="text-lo-silver leading-snug">{analysis.fundamentals.summary}</div>
          </div>
        </div>
      )}

      {/* TAB 3: MUERTES Y CONSECUENCIAS */}
      {tab === 'DEATHS' && (
        <div data-testid="postgame-deaths" className="space-y-2.5">
          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold text-lo-beige">{t('overlay.post.deathsTitle')}</div>
            <div className="text-[11px] text-lo-silver">
              {t('overlay.post.deathsStats', {
                total: analysis.deaths.totalDeaths,
                uncomp: analysis.deaths.uncompensatedDeaths,
                preObj: analysis.deaths.preObjectiveDeaths,
              })}
            </div>
            <p className="text-[11px] text-lo-silver leading-snug">{analysis.deaths.summary}</p>
          </div>

          {analysis.deaths.events.length === 0 ? (
            <div className="text-[11px] text-emerald-300">{t('overlay.post.noDeaths')}</div>
          ) : (
            <ul className="divide-y divide-white/10 border border-white/10 rounded-lg">
              {analysis.deaths.events.map((d) => (
                <li key={d.index} className="px-2.5 py-2 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-lo-beige">
                      {d.timeLabel} · {t(PHASE_KEY[d.phase])}
                    </span>
                    <span
                      className={
                        d.impactLevel === 'CRITICAL'
                          ? 'text-lo-red font-semibold'
                          : d.impactLevel === 'HIGH'
                            ? 'text-amber-300 font-semibold'
                            : 'text-lo-silver'
                      }
                    >
                      {d.traded ? t('overlay.post.deathTraded') : t('overlay.post.deathUntraded')}
                    </span>
                  </div>
                  <div className="text-lo-silver leading-snug">{d.summary}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* TAB 4: PATRONES RECURRENTES */}
      {tab === 'PATTERNS' && (
        <div data-testid="postgame-patterns" className="space-y-2.5">
          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold text-lo-beige">
              {t('overlay.post.patternsTitle')} ({analysis.recurringPatterns.sampleSize})
            </div>
            <p className="text-[11px] text-lo-silver leading-snug">{analysis.recurringPatterns.summary}</p>
          </div>

          {analysis.recurringPatterns.insufficientSample ? (
            <div className="text-[11px] text-amber-300">{t('overlay.post.patternsInsufficient')}</div>
          ) : analysis.recurringPatterns.patterns.length === 0 ? (
            <div className="text-[11px] text-lo-silver">{analysis.recurringPatterns.summary}</div>
          ) : (
            <ul className="divide-y divide-white/10 border border-white/10 rounded-lg">
              {analysis.recurringPatterns.patterns.map((pt) => (
                <li key={pt.id} className="px-2.5 py-2 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-lo-beige">{pt.title}</span>
                    <span className={pt.kind === 'IMPROVE' ? 'text-amber-300 whitespace-nowrap shrink-0' : 'text-emerald-300 whitespace-nowrap shrink-0'}>
                      {pt.kind === 'IMPROVE' ? t('overlay.post.patternImprove') : t('overlay.post.patternStrength')}
                    </span>
                  </div>
                  <div className="text-lo-silver">{pt.metricText}</div>
                  <div className="text-lo-beige/90 leading-snug">{pt.action}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
