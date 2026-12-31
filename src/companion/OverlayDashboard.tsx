/**
 * Panel completo del overlay (ventana ancha). Columnas:
 *  - izquierda: el campeón en foco (puntajes, maestría, WR, sinergia/counter promedio) y la grilla de recomendaciones;
 *  - centro: tu línea contra cada rival y la fuerza de ambos equipos por fase;
 *  - derecha: sinergia con cada aliado, counter contra cada rival y la lectura del duelo elegido.
 * Todo viene del motor y de la evidencia de ladder; donde falta muestra se muestra "–".
 */
import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import type { Champion, Role } from '../types';
import type { CompanionState } from './lcuMapper';
import type { PersonalizedRecommendation, PlayerProfile } from './playerProfile';
import { computeFocusInsight, evaluateComfortCounterWarning, teamStats, type FocusInsight, type PairValue } from './overlayInsights';
import { buildMatchupCoach } from '../matchup/matchupCoach';
import { loadLadderRelations } from '../utils/ladderRelations';
import { ladderRole } from '../utils/ladderMeta';
import { computeBlindPickSafety } from './blindPickSafety';
import OverlayBuild from './OverlayBuild';
import type { EvidenceScoreBreakdown, RecommendMode } from './recommendMode';
import { SafeImg } from './SafeImg';
import { roleLabel } from './overlayHelpers';
import { Card, Chip, PickTile, Portrait } from './ui';

const sg = (n: number | null, d = 1) => (n === null ? '–' : `${n > 0 ? '+' : ''}${n.toFixed(d)}`);
const col = (n: number | null) => (n === null ? 'text-lo-silver/60' : n >= 1 ? 'text-emerald-300' : n <= -1 ? 'text-red-300' : 'text-amber-300');

function Icon({ c, size = 36, ring = '', dim = false }: { c?: Champion; size?: number; ring?: string; dim?: boolean }) {
  return <Portrait champ={c} size={size} ring={ring} dim={dim} />;
}
function Panel({ title, children, testid, aside }: { title: string; children: ReactNode; testid?: string; aside?: ReactNode }) {
  return <Card title={title} aside={aside} testid={testid}>{children}</Card>;
}
function Stat({ label, value, tone = '' }: { label: string; value: string; tone?: string }) {
  return <div className="flex items-baseline justify-between gap-3 border-b border-white/[0.06] py-1.5 text-[12px] last:border-0"><span className="text-lo-silver">{label}</span><b className={`tabular-nums text-[13px] ${tone}`}>{value}</b></div>;
}
function VersusBar({ left, right, max = 4, fmt }: { left: number | null; right: number | null; max?: number; fmt?: (v: number | null) => string }) {
  const f = fmt ?? ((v: number | null) => (v === null ? '–' : v.toFixed(1)));
  const pct = (v: number | null) => (v === null ? 0 : Math.max(0, Math.min(100, (v / max) * 100)));
  return (
    <div className="flex items-center gap-3 text-[12px]">
      <span className="w-9 text-right font-semibold tabular-nums text-sky-300">{f(left)}</span>
      <div className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-black/40"><div className="flex justify-end" style={{ width: '50%' }}><div className="bg-sky-400/80" style={{ width: `${pct(left)}%` }} /></div><div className="flex" style={{ width: '50%' }}><div className="bg-red-400/80" style={{ width: `${pct(right)}%` }} /></div></div>
      <span className="w-9 font-semibold tabular-nums text-rose-300">{f(right)}</span>
    </div>
  );
}

export interface DashboardProps {
  state: CompanionState; champ: (id: string | null | undefined) => Champion | undefined; recs: Array<PersonalizedRecommendation & { evidence?: EvidenceScoreBreakdown }>; banRecs: PersonalizedRecommendation[];
  profile: PlayerProfile; personal: boolean; allyIds: string[]; showBuild: boolean; autoImport?: boolean;
  recommendMode?: RecommendMode;
  /** Arquitectura v2: reemplaza la lista de picks heredada por esta vista. */
  v2Panel?: ReactNode;
  v2FocusId?: string | null;
}

const OverlayDashboard = memo(function OverlayDashboard({ state, champ, recs, banRecs, profile, personal, allyIds, showBuild, autoImport, recommendMode, v2Panel, v2FocusId }: DashboardProps) {
  const { t } = useTranslation();
  const [rel, setRel] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [enemyFocus, setEnemyFocus] = useState<string | null>(null);
  useEffect(() => { let on = true; loadLadderRelations().then(() => on && setRel(true)).catch(() => {}); return () => { on = false; }; }, []);

  const role = state.myRole;
  const me = state.allies.find((a) => a.isMe);
  const myPickId = me?.championId ?? null;
  const focusId = picked ?? myPickId ?? me?.intentChampionId ?? recs[0]?.championId ?? v2FocusId ?? null;
  const focusRec = recs.find((r) => r.championId === focusId) ?? null;
  const enemies = state.enemyPickedIds.filter(Boolean);
  const alliesPicked = state.allies.map((a) => ({ id: (a.isMe ? focusId : a.championId ?? a.intentChampionId) ?? '', role: a.role }));
  const inferredPosteriors = useMemo(() => {
    const m = new Map<string, Readonly<Record<Role, number>>>();
    for (const inf of state.inferredEnemyRoles ?? []) m.set(inf.championId, inf.posteriors);
    return m;
  }, [state.inferredEnemyRoles]);
  const insight = useMemo<FocusInsight | null>(() => (focusId && role && rel ? computeFocusInsight(focusId, role, alliesPicked.filter((a) => !!a.id), enemies, inferredPosteriors) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [focusId, role, rel, state.allies, state.enemyPickedIds, inferredPosteriors]);
  const myIds = alliesPicked.map((a) => a.id).filter(Boolean);
  const mine = useMemo(() => teamStats(myIds, alliesPicked), [myIds.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const theirs = useMemo(() => teamStats(enemies), [enemies.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const coach = useMemo(() => { if (!focusId || !role || !enemyFocus) return null; try { return buildMatchupCoach(role, focusId, enemyFocus); } catch { return null; } }, [focusId, role, enemyFocus]);
  const pc = focusId ? profile.champions[focusId] : undefined;
  const wr = insight?.championWinRate;
  const focusRoleMeta = useMemo(() => (focusId && role ? ladderRole(focusId, role) : null), [focusId, role]);
  const blindSafety = useMemo(() => (focusId && role && rel ? computeBlindPickSafety(focusId, role) : null), [focusId, role, rel]);
  const focusComfortWarn = useMemo(() => (personal && focusRec
    ? evaluateComfortCounterWarning({
        comfort: focusRec.personal.comfort,
        evidenceLanePts: focusRec.evidence?.lanePts ?? null,
        laneScore: focusRec.laneScore ?? null,
        deltaLane: focusRec.deltaLane ?? null,
        blindSafety,
      })
    : null), [personal, focusRec, blindSafety]);
  const focusWorstLabel = blindSafety?.worstCounter
    ? `${champ(blindSafety.worstCounter.enemyId)?.name ?? blindSafety.worstCounter.enemyId} ${(blindSafety.worstCounter.winRate * 100).toFixed(1)}%`
    : '–';
  const focusLaneWarnValue = focusComfortWarn
    ? (focusComfortWarn.lanePts !== null ? `${focusComfortWarn.lanePts > 0 ? '+' : ''}${focusComfortWarn.lanePts.toFixed(1)} pp` : focusComfortWarn.laneScore !== null ? `${Math.round(focusComfortWarn.laneScore)}/100` : focusComfortWarn.deltaLane !== null ? sg(focusComfortWarn.deltaLane, 0) : '–')
    : '';
  const inferredByEnemy = useMemo(() => {
    const m = new Map<string, { role: Role; pct: number }>();
    for (const inf of state.inferredEnemyRoles ?? []) {
      if (inf.confidence >= 0.4) m.set(inf.championId, { role: inf.bestRole, pct: Math.round(inf.confidence * 100) });
    }
    return m;
  }, [state.inferredEnemyRoles]);
  const focusLane = focusRec ? (typeof focusRec.laneScore === 'number' ? focusRec.laneScore : typeof focusRec.deltaLane === 'number' ? Math.round(50 + focusRec.deltaLane) : null) : null;
  const dash = '–';
  const ph = (v: number | null) => (v === null ? dash : v.toFixed(1));
  const adv = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);

  return (
    <div data-testid="overlay-dashboard" className="grid items-start gap-4" style={{ gridTemplateColumns: 'minmax(0,1.75fr) minmax(300px,1fr)' }}>
      {/* Izquierda: qué elegir y contra quién */}
      <div className="min-w-0 space-y-4">
        {showBuild && focusId && role && (
          <Card title={t('ovl.tab.build')} testid="dash-build"><OverlayBuild championId={focusId} championName={champ(focusId)?.name ?? focusId} role={role} allies={allyIds} enemies={state.enemyPickedIds} autoImport={autoImport} /></Card>
        )}
        <Panel title={t('ovl.dash.recs')} testid="dash-recs" aside={role ? roleLabel(role, t, 'upper') : undefined}>
          {v2Panel ?? (<ul className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
            {recs.slice(0, 10).map((r, i) => {
              const total = Math.round(r.overallScore ?? r.baseScore);
              const lane = typeof r.laneScore === 'number' ? r.laneScore : typeof r.deltaLane === 'number' ? Math.round(50 + r.deltaLane) : null;
              const comp = typeof r.compScore === 'number' ? r.compScore : typeof r.deltaComp === 'number' ? Math.round(50 + r.deltaComp) : null;
              const pcr = profile.champions[r.championId];
              return (
                <PickTile
                  key={r.championId}
                  rank={i + 1}
                  champ={champ(r.championId)}
                  fallbackName={r.championId}
                  total={total}
                  lane={lane}
                  comp={comp}
                  best={i === 0}
                  selected={r.championId === focusId}
                  top={Math.max(1, ...recs.slice(0, 10).map((x) => Math.round(x.overallScore ?? x.baseScore)))}
                  title={`${champ(r.championId)?.name ?? r.championId}\n${r.reasoning}`}
                  chips={<>{personal && pcr && pcr.level > 0 && <Chip tone="brand">M{pcr.level}</Chip>}{personal && r.personal.comfort !== 'NONE' && <Chip tone="info">{t(`overlay.comfort.${r.personal.comfort}` as TranslationKey)}</Chip>}</>}
                  testids={{ tile: 'dash-rec-item', toggle: 'dash-rec' }}
                  onClick={() => setPicked(r.championId)}
                />
              );
            })}
          </ul>)}
          {recs.length === 0 && !v2Panel && <p className="text-[12px] text-lo-silver">{t('overlay.rec.loading')}</p>}
        </Panel>
        <div className="grid items-start gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
          <Panel title={t('ovl.dash.laneVs')} testid="dash-lane">
          {enemies.length === 0 ? <p className="text-[11px] text-lo-silver">{t('ovl.dash.noEnemies')}</p> : (
            <ul className="space-y-1">{insight?.counter.map((c) => {
              const est = inferredByEnemy.get(c.id);
              const sub = est ? t('ovl.dash.roleEst', { role: roleLabel(est.role, t, 'upper'), pct: est.pct }) : undefined;
              return <PairRow key={c.id} c={champ(c.id)} me={champ(focusId)} v={c} sub={sub} active={enemyFocus === c.id} onClick={() => setEnemyFocus(enemyFocus === c.id ? null : c.id)} />;
            })}</ul>
          )}
          <p className="text-[9px] text-lo-silver/60 mt-1">{t('ovl.dash.noRoleNote')}</p>
        </Panel>
          <Panel title={t('ovl.dash.teamStats')} testid="dash-team">
          <div className="flex justify-between text-[9px] uppercase text-lo-silver/70 mb-1"><span className="text-sky-300">{t('ovl.dash.myTeam')}</span><span className="text-red-300">{t('ovl.dash.enemyTeam')}</span></div>
          <div className="space-y-1.5">
            {([['early', t('ovl.dash.early')], ['mid', t('ovl.dash.mid')], ['late', t('ovl.dash.late')]] as const).map(([k, label]) => (
              <div key={k}><div className="text-[10px] text-lo-silver mb-0.5">{label}</div><VersusBar left={mine[k]} right={theirs[k]} /></div>
            ))}
            <div><div className="text-[10px] text-lo-silver mb-0.5">{t('ovl.dash.ad')}</div><VersusBar left={mine.physical} right={theirs.physical} max={1} fmt={(v) => (v === null ? dash : `${Math.round(v * 100)}%`)} /></div>
            <div><div className="text-[10px] text-lo-silver mb-0.5">{t('ovl.dash.frontline')}</div><VersusBar left={mine.frontline} right={theirs.frontline} max={3} fmt={(v) => (v === null ? dash : String(v))} /></div>
          </div>
        </Panel>
        </div>
      </div>

      {/* Derecha: el campeón en foco y su contexto */}
      <div className="min-w-0 space-y-4">
        <Panel title={t('ovl.dash.focus')} testid="dash-focus">
          <div className="mb-3 flex items-center gap-3">
            <Icon c={champ(focusId)} size={64} ring="ring-2 ring-lo-gold" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 truncate text-[17px] font-bold">
                <span className="truncate">{champ(focusId)?.name ?? dash}</span>
              </div>
              <div className="text-[10px] text-lo-silver">{role ? roleLabel(role, t, 'upper') : dash}{!picked && !myPickId && me?.intentChampionId ? ` · ${t('ovl.dash.hover')}` : ''}</div>
            </div>
            {picked && <button type="button" onClick={() => setPicked(null)} className="ml-auto text-[10px] underline text-lo-silver hover:text-lo-gold">{t('ovl.dash.auto')}</button>}
          </div>
          <div className="mb-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-lo-gold/15 border border-lo-gold/40 p-3 text-center"><div className="text-[10px] font-semibold uppercase tracking-wider text-lo-silver">{t('ovl.col.total')}</div><div data-testid="dash-total" className="text-[30px] leading-tight font-bold text-lo-goldtext tabular-nums">{focusRec ? Math.round(focusRec.overallScore ?? focusRec.baseScore) : dash}</div></div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 text-center"><div className="text-[10px] font-semibold uppercase tracking-wider text-lo-silver">{t('ovl.col.lane')}</div><div className="text-[30px] leading-tight font-bold tabular-nums"><span className={focusLane == null ? 'text-lo-silver/60' : focusLane >= 56 ? 'text-emerald-300' : focusLane <= 44 ? 'text-rose-300' : 'text-lo-beige'}>{focusLane ?? dash}</span></div></div>
          </div>
          {focusRec?.evidence && (
            <Stat
              label={t('ovl.dash.evTotal')}
              value={`${focusRec.evidence.totalEvidencePts > 0 ? '+' : ''}${focusRec.evidence.totalEvidencePts.toFixed(1)} pp`}
              tone={focusRec.evidence.totalEvidencePts >= 0.5 ? 'text-emerald-300' : focusRec.evidence.totalEvidencePts <= -0.5 ? 'text-red-300' : ''}
            />
          )}
          <Stat label={t('ovl.dash.mastery')} value={personal && pc && pc.points > 0 ? `M${pc.level} · ${pc.points >= 1000 ? Math.round(pc.points / 1000) + 'k' : pc.points}` : dash} />
          <Stat label={t('ovl.dash.wr')} value={wr != null ? `${(wr * 100).toFixed(1)}%` : dash} tone={wr != null ? (wr >= 0.52 ? 'text-emerald-300' : wr <= 0.48 ? 'text-red-300' : 'text-amber-300') : ''} />
          <Stat label={t('ovl.dash.edge10')} value={focusRoleMeta?.edge10 != null ? `${focusRoleMeta.edge10 > 0 ? '+' : ''}${Math.round(focusRoleMeta.edge10)}g` : dash} tone={focusRoleMeta?.edge10 != null ? (focusRoleMeta.edge10 >= 100 ? 'text-emerald-300' : focusRoleMeta.edge10 <= -100 ? 'text-red-300' : 'text-amber-300') : ''} />
          <Stat label={t('ovl.dash.blindSafety')} value={blindSafety ? `${blindSafety.score}/100` : dash} tone={blindSafety ? (blindSafety.tier === 'SAFE' ? 'text-emerald-300' : blindSafety.tier === 'RISKY' ? 'text-red-300' : 'text-amber-300') : ''} />
          {blindSafety?.worstCounter && (
            <div data-testid="dash-blind-worst" className="flex items-baseline justify-between gap-2 text-[10px]">
              <span className="text-lo-silver/80">{t('ovl.dash.blindWorst')}</span>
              <span className={`tabular-nums ${blindSafety.worstCounter.winRate < 0.48 ? 'text-red-300' : 'text-amber-300'}`}>
                {champ(blindSafety.worstCounter.enemyId)?.name ?? blindSafety.worstCounter.enemyId} {(blindSafety.worstCounter.winRate * 100).toFixed(1)}% (n={Math.round(blindSafety.worstCounter.games)})
              </span>
            </div>
          )}
          {focusComfortWarn && (
            <div data-testid="dash-comfort-warning" className="my-1 rounded border border-amber-400/30 bg-amber-500/10 px-1.5 py-1 text-[10px] text-amber-200 leading-snug">
              {focusComfortWarn.reason === 'both'
                ? t('ovl.comfort.warn.both', { v: focusLaneWarnValue, score: focusComfortWarn.blindScore ?? '–', worst: focusWorstLabel })
                : focusComfortWarn.reason === 'blind'
                  ? t('ovl.comfort.warn.blind', { score: focusComfortWarn.blindScore ?? '–', worst: focusWorstLabel })
                  : t('ovl.comfort.warn.lane', { v: focusLaneWarnValue })}
            </div>
          )}
          <Stat label={t('ovl.dash.synAvg')} value={sg(insight?.synAvg ?? null)} tone={col(insight?.synAvg ?? null)} />
          <Stat label={t('ovl.dash.cntAvg')} value={sg(insight?.cntAvg ?? null)} tone={col(insight?.cntAvg ?? null)} />
          <Stat label={t('ovl.dash.ad')} value={mine.physical === null ? dash : `${Math.round(mine.physical * 100)}%`} tone={mine.physical !== null && (mine.physical > 0.8 || mine.physical < 0.2) ? 'text-red-300' : ''} />
          <Stat label={t('ovl.dash.early')} value={sg(adv(mine.early, theirs.early))} tone={col(adv(mine.early, theirs.early))} />
        </Panel>
        <Panel title={t('ovl.dash.synergy')} testid="dash-synergy">
          <ul className="space-y-1">{insight?.synergy.length ? insight.synergy.map((s) => <PairRow key={s.id} c={champ(s.id)} me={champ(focusId)} v={s} sub={s.role ? roleLabel(s.role, t, 'upper') : undefined} />) : <li className="text-[11px] text-lo-silver">{dash}</li>}</ul>
        </Panel>
        <Panel title={t('ovl.dash.counter')} testid="dash-counter">
          <ul className="space-y-1">{insight?.counter.length ? insight.counter.map((s) => <PairRow key={s.id} c={champ(s.id)} me={champ(focusId)} v={s} enemy />) : <li className="text-[11px] text-lo-silver">{dash}</li>}</ul>
        </Panel>
        <Panel title={enemyFocus ? t('ovl.dash.duel', { n: champ(enemyFocus)?.name ?? enemyFocus }) : t('ovl.dash.duelPick')} testid="dash-duel">
          {!coach ? <p className="text-[11px] text-lo-silver">{t('ovl.dash.duelHelp')}</p> : (
            <div className="space-y-1 text-[11px]">
              <p className="text-lo-beige leading-snug">{coach.verdict}</p>
              <ul className="space-y-0.5">{coach.windows.map((w) => <li key={w.phase} className="flex justify-between"><span className="text-lo-silver">{w.phase === 'EARLY' ? t('ovl.dash.early') : w.phase === 'MID' ? t('ovl.dash.mid') : t('ovl.dash.late')}</span><b className={w.edge === 'YOU' ? 'text-emerald-300' : w.edge === 'ENEMY' ? 'text-red-300' : 'text-amber-300'}>{w.edge === 'YOU' ? t('ovl.dash.edgeYou') : w.edge === 'ENEMY' ? t('ovl.dash.edgeEnemy') : t('ovl.dash.edgeEven')}</b></li>)}</ul>
              <p className="text-lo-silver"><b>{t('ovl.dash.trades')}</b> {coach.trades.text}</p>
              <p className="text-lo-silver"><b>{t('ovl.dash.allin')}</b> {coach.allIn.text}</p>
            </div>
          )}
        </Panel>
        {banRecs.length > 0 && (
          <Panel title={t('ovl.bans')} testid="dash-bans">
            <div className="flex flex-wrap gap-1">{banRecs.map((r) => <span key={r.championId} className="flex flex-col items-center" title={`${champ(r.championId)?.name ?? r.championId}\n${r.reasoning}`}><Icon c={champ(r.championId)} size={30} /><span className="text-[9px] text-lo-gold font-bold">{Math.round(r.overallScore ?? r.baseScore)}</span></span>)}</div>
          </Panel>
        )}
      </div>
    </div>
  );
});

export default OverlayDashboard;

function PairRow({ c, me, v, sub, enemy = false, active = false, onClick }: { key?: string | number; c?: Champion; me?: Champion; v: PairValue; sub?: string; enemy?: boolean; active?: boolean; onClick?: () => void }) {
  const body = (
    <>
      <span className="flex items-center"><Icon c={me} size={24} /><span className="-ml-2"><Icon c={c} size={28} ring={enemy ? 'ring-1 ring-red-400/70' : 'ring-1 ring-sky-400/70'} /></span></span>
      <span className="min-w-0 flex-1 text-left"><span className="block text-[13px] font-medium truncate">{c?.name ?? v.id}</span>{(sub || v.games > 0) && <span className="block text-[10px] text-lo-silver/60">{sub ? `${sub} · ` : ''}{v.games > 0 ? `${Math.round(v.games)}p` : ''}</span>}</span>
      <b data-testid="dash-pair-value" className={`tabular-nums text-[14px] ${col(v.value)}`}>{sg(v.value)}</b>
    </>
  );
  return onClick
    ? <li><button type="button" onClick={onClick} aria-pressed={active} className={`w-full flex items-center gap-3 rounded-lg px-2 py-1.5 ${active ? 'bg-lo-gold/15 ring-1 ring-lo-gold/60' : 'hover:bg-white/10'}`}>{body}</button></li>
    : <li className="flex items-center gap-3 px-2 py-1.5">{body}</li>;
}
