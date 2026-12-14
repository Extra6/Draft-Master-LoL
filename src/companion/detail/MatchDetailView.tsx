import { Fragment, useEffect, useMemo, useState, type Key, type ReactNode } from 'react';
import { requestViewProfile, regionFromMatchId } from '../../profile/profileStore';
import { useTranslation, type TranslationKey } from '../../i18n';
import type { PostGameAnalysis, PostGameMatchInput } from '../postGame';
import type { MatchDetail, MatchDetailPlayer } from '../matchDetailTypes';
import { buildFeed, fmtClock, groupFights, groupPurchases, laneOpponent, myDuels, seriesDiff, teamGoldDiff, type FeedItem } from './matchDetailModel';
import { champName } from './champInfo';
import { rankPlayers, type RankedPlayer, type RankFeature } from './matchRanking';
import { ladderItemContext, ladderVs, loadLadderRelations } from '../../utils/ladderRelations';
import { ROLE_MAP, analyzeTeams, laneAverage, laneMatchup, laneRows, teamCompValue, teamPlans } from './matchComps';
import { buildMatchCoach, type CoachFinding, type Txt } from './matchCoach';
import { SHARDS, SHARD_ROWS, shardUrl } from './statShards';
import { DamageBar, LineChart, VsBar, type ChartMarker, type LineSeries } from './charts';
import { useChampionSkills, useDdragon, type Ddragon } from './useDdragon';

type SubTab = 'summary' | 'analysis' | 'build' | 'charts' | 'lane' | 'timeline';
const SUBTABS: SubTab[] = ['summary', 'analysis', 'build', 'charts', 'lane', 'timeline'];
const BLUE = '#38bdf8'; const RED = '#f87171'; const GOLD = '#fbbf24'; const GREEN = '#34d399';
const k = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n)));
const sign = (n: number) => `${n > 0 ? '+' : ''}${k(n)}`;
const kdaOf = (p: MatchDetailPlayer) => Math.round(((p.kills + p.assists) / Math.max(1, p.deaths)) * 100) / 100;

function Img({ src, alt, size, round = false, className = '' }: { key?: Key; src: string | null; alt: string; size: number; round?: boolean; className?: string }) {
  return src
    ? <img src={src} alt={alt} title={alt} width={size} height={size} draggable={false} className={`${round ? 'rounded-full' : 'rounded'} border border-white/15 ${className}`} />
    : <div title={alt} style={{ width: size, height: size }} className={`${round ? 'rounded-full' : 'rounded'} bg-white/8 border border-white/10 ${className}`} />;
}
const Champ = ({ dd, p, size = 28 }: { key?: Key; dd: Ddragon; p: Pick<MatchDetailPlayer, 'championName'> & { championId?: string | null }; size?: number }) => <Img src={dd.champUrl(p.championName)} alt={champName(p)} size={size} />;
const ItemImg = ({ dd, id, size = 24, sold = false }: { key?: Key; dd: Ddragon; id: number; size?: number; sold?: boolean }) => id > 0 ? <Img src={dd.itemUrl(id)} alt={dd.itemName(id)} size={size} className={sold ? 'opacity-40 grayscale' : ''} /> : <div style={{ width: size, height: size }} className="rounded bg-black/40 border border-white/10" />;

function Scoreboard({ detail, myId, dd, team, maxDmg, ranks, region }: { detail: MatchDetail; myId: number; dd: Ddragon; team: 100 | 200; maxDmg: number; ranks: Map<number, RankedPlayer>; region: string }) {
  const { t } = useTranslation();
  const ps = detail.players.filter((p) => p.teamId === team);
  const win = ps[0]?.win;
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className={`rounded-lg border ${win ? 'border-emerald-400/30' : 'border-red-400/30'} bg-black/30 overflow-x-auto`} data-testid={`md-team-${team}`}>
      <div className={`px-2 py-1 text-[11px] font-bold uppercase ${win ? 'text-emerald-300' : 'text-red-300'}`}>{t(win ? 'hist.win' : 'hist.loss')} · {ps.reduce((a, p) => a + p.kills, 0)} / {ps.reduce((a, p) => a + p.deaths, 0)} / {ps.reduce((a, p) => a + p.assists, 0)} · {k(ps.reduce((a, p) => a + p.goldEarned, 0))} {t('md.gold')}</div>
      <table className="w-full text-[11px] min-w-[720px]">
        <thead><tr className="text-lo-silver/70 text-left"><th className="px-2">#</th><th>{t('md.rank.col')}</th><th>{t('md.col.player')}</th><th>{t('hist.kda')}</th><th>KP</th><th className="w-28">{t('md.col.damage')}</th><th>CS</th><th>{t('md.col.vision')}</th><th>{t('md.col.items')}</th></tr></thead>
        <tbody>
          {ps.map((p) => (
            <Fragment key={p.participantId}><tr key={p.participantId} data-testid="md-row" onClick={() => setOpen(open === p.participantId ? null : p.participantId)} className={`border-t border-white/5 cursor-pointer hover:bg-white/5 ${p.participantId === myId ? 'bg-lo-gold/10' : ''}`}>
              <td className="px-2 text-center">{(() => { const r = ranks.get(p.participantId); return r ? <span className={`font-bold ${r.badge ? 'text-lo-gold' : 'text-lo-silver'}`}>{r.rank}{r.badge ? <span className="block text-[8px] leading-none">{r.badge}</span> : null}</span> : null; })()}</td>
              <td>{(() => { const r = ranks.get(p.participantId); return r ? <span data-testid="md-score" className={`inline-block min-w-[34px] text-center rounded px-1.5 py-0.5 text-[11px] font-bold ${r.score >= 7 ? 'bg-emerald-500/20 text-emerald-300' : r.score >= 4.5 ? 'bg-white/10 text-lo-beige' : 'bg-red-500/20 text-red-300'}`}>{r.score.toFixed(1)}</span> : null; })()}</td>
              <td className="px-2 py-1"><div className="flex items-center gap-1.5">
                <Champ dd={dd} p={p} size={30} />
                <div className="flex flex-col gap-0.5"><Img src={dd.spellUrl(p.spells[0])} alt={dd.spellName(p.spells[0])} size={13} /><Img src={dd.spellUrl(p.spells[1])} alt={dd.spellName(p.spells[1])} size={13} /></div>
                {p.perks && <div className="flex flex-col gap-0.5 items-center"><Img round src={dd.runeUrl(p.perks.selections[0])} alt={dd.runeName(p.perks.selections[0])} size={15} /><Img round src={dd.runeUrl(p.perks.selections[4] ?? 0)} alt={dd.runeName(p.perks.selections[4] ?? 0)} size={11} /></div>}
                <div className="min-w-0"><div className={`truncate max-w-[110px] ${p.participantId === myId ? 'text-lo-gold font-bold' : 'text-lo-beige'}`}>{p.summonerName || champName(p)}</div><div className="text-[10px] text-lo-silver/70">{champName(p)} · {t('md.lvl', { n: p.level })}</div>{(p.puuid || (p.summonerName && p.tagLine)) && <button type="button" data-testid="md-view-profile" onClick={(e) => { e.stopPropagation(); requestViewProfile({ gameName: p.summonerName, tagLine: p.tagLine ?? '', region, puuid: p.puuid }); }} className="text-[10px] text-lo-gold/80 hover:text-lo-gold underline">{t('md.viewProfile')}</button>}</div>
              </div></td>
              <td><div className="font-bold">{p.kills}/{p.deaths}/{p.assists}</div><div className="text-[10px] text-lo-silver/70">{kdaOf(p)}:1</div></td>
              <td>{Math.round(p.killParticipation * 100)}%</td>
              <td><div className="text-[10px]">{k(p.damageToChampions)}</div><DamageBar physical={p.damagePhysical} magic={p.damageMagic} trueD={p.damageTrue} max={maxDmg} /></td>
              <td>{p.cs}<div className="text-[10px] text-lo-silver/70">{p.csPerMin}/m</div></td>
              <td>{p.visionScore}<div className="text-[10px] text-lo-silver/70">{p.wardsPlaced}/{p.wardsKilled}/{p.controlWards}</div></td>
              <td><div className="flex gap-0.5">{p.items.map((id, i) => <ItemImg key={i} dd={dd} id={id} size={22} />)}</div></td>
            </tr>
            {open === p.participantId && <tr data-testid="md-rank-detail" className="bg-black/40"><td colSpan={9} className="px-3 py-2"><RankDetail detail={detail} p={p} r={ranks.get(p.participantId)} /></td></tr>}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CoachBlock({ match, analysis, dd, onJump }: { match: PostGameMatchInput; analysis: PostGameAnalysis | null; dd: Ddragon; onJump: (sec: number) => void }) {
  const { t } = useTranslation();
  const rep = useMemo(() => buildMatchCoach(match, analysis, { itemInfo: dd.itemInfo }), [match, analysis, dd]);
  const tx = (x: Txt) => t(x.key as TranslationKey, x.params ? Object.fromEntries(Object.entries(x.params).map(([k, v]) => [k, typeof v === 'string' && v.startsWith('@') ? t(v.slice(1) as TranslationKey) : v])) : undefined);
  const sevCls = ['', 'border-sky-400/40 text-sky-300', 'border-amber-400/50 text-amber-300', 'border-red-400/60 text-red-300'];
  const card = (f: CoachFinding) => (
    <div key={f.id} data-testid="md-finding" className={`rounded-lg border bg-black/30 p-2.5 space-y-1 ${f.kind === 'ISSUE' ? 'border-white/10' : 'border-emerald-400/25'}`}>
      <div className="flex items-start gap-2">
        {f.kind === 'ISSUE' && <span className={`shrink-0 px-1.5 rounded border text-[9px] uppercase ${sevCls[f.severity]}`}>{t(`md.coach.sev.${f.severity}` as TranslationKey)}</span>}
        <div className="text-xs font-bold text-lo-beige flex-1">{tx(f.title)}</div>
        {f.sec !== undefined && <button type="button" data-testid="md-jump" onClick={() => onJump(f.sec!)} className="shrink-0 px-1.5 rounded border border-lo-gold/40 text-lo-gold text-[10px]">▶ {fmtClock(f.sec)}</button>}
      </div>
      {f.evidence.length > 0 && <ul className="text-[11px] text-lo-silver space-y-0.5">{f.evidence.map((e, i) => <li key={i}>· {tx(e)}</li>)}</ul>}
      {f.action && <div className="text-[11px] text-lo-gold">→ {tx(f.action)}</div>}
    </div>
  );
  return (
    <div className="space-y-3" data-testid="md-coach">
      <div>
        <div className="text-xs font-bold text-amber-300 uppercase mb-1">{t('md.coach.issues')}</div>
        <div className="grid md:grid-cols-2 gap-2">{rep.issues.length ? rep.issues.map(card) : <div className="text-xs text-emerald-300">{t('md.coach.noIssues')}</div>}</div>
      </div>
      {rep.strengths.length > 0 && <div><div className="text-xs font-bold text-emerald-300 uppercase mb-1">{t('md.coach.strengths')}</div><div className="grid md:grid-cols-2 gap-2">{rep.strengths.map(card)}</div></div>}
      {rep.nextGame.length > 0 && <div className="rounded-lg border border-lo-gold/40 bg-lo-gold/5 p-2.5"><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.coach.next')}</div><ol className="text-[11px] text-lo-beige space-y-0.5 list-decimal list-inside" data-testid="md-next">{rep.nextGame.map((a, i) => <li key={i}>{tx(a)}</li>)}</ol></div>}
    </div>
  );
}

function RankDetail({ detail, p, r }: { detail: MatchDetail; p: MatchDetailPlayer; r?: RankedPlayer }) {
  const { t } = useTranslation();
  if (!r) return null;
  const f = (x: RankFeature) => t(`md.rank.f.${x}` as TranslationKey);
  const rows = [...r.contributions].filter((c) => Math.abs(c.value) >= 0.005).sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 8);
  const scale = Math.max(0.3, ...rows.map((c) => Math.abs(c.value)));
  return (
    <div className="space-y-1.5" data-testid="md-rank-info">
      <div className="flex items-center gap-2 text-[11px]"><b className="text-lo-gold">{t('md.rank.of', { r: r.rank, s: r.score.toFixed(1) })}</b>{r.badge && <span className="px-1 rounded bg-lo-gold/20 text-lo-gold text-[9px] font-bold">{r.badge}</span>}</div>
      <div className="text-[10px] text-lo-silver/70">{t('md.rank.how')} — {t('md.rank.note')}</div>
      <div className="grid sm:grid-cols-2 gap-x-4 gap-y-0.5">
        {rows.map((c) => (
          <div key={c.feature} className="flex items-center gap-2 text-[10px]">
            <span className="w-24 text-lo-silver truncate">{f(c.feature)}</span>
            <div className="relative flex-1 h-1.5 bg-white/10 rounded"><div className="absolute top-0 h-full w-px bg-white/30" style={{ left: '50%' }} /><div className={`absolute top-0 h-full rounded ${c.value >= 0 ? 'bg-emerald-400' : 'bg-red-400'}`} style={c.value >= 0 ? { left: '50%', width: `${(c.value / scale) * 50}%` } : { right: '50%', width: `${(-c.value / scale) * 50}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="text-[11px]">{r.strengths.length > 0 && <span className="text-emerald-300">{t('md.rank.strong')}: {r.strengths.map(f).join(', ')}</span>}{r.weaknesses.length > 0 && <span className="text-red-300">{r.strengths.length ? ' · ' : ''}{t('md.rank.weak')}: {r.weaknesses.map(f).join(', ')}</span>}</div>
    </div>
  );
}

function CompPanel({ match, detail, dd }: { match: PostGameMatchInput; detail: MatchDetail; dd: Ddragon }) {
  const { t, locale } = useTranslation();
  const comps = analyzeTeams(detail);
  const mu = laneMatchup(detail, match.myParticipantId);
  const myTeam = detail.players.find((p) => p.participantId === match.myParticipantId)?.teamId;
  const [open, setOpen] = useState<Record<number, boolean>>({ 100: true, 200: true });
  const stCls: Record<string, string> = { STRONG: 'text-emerald-300 border-emerald-400/40', VIABLE: 'text-sky-300 border-sky-400/40', WEAK: 'text-red-300 border-red-400/40', UNRESOLVED: 'text-lo-silver border-white/20' };
  const compValues = Object.fromEntries(comps.map((c) => [c.teamId, teamCompValue(detail, c.teamId)])) as Record<number, number | null>;
  const detailOf = (c: ReturnType<typeof analyzeTeams>[number]) => {
    const plans = teamPlans(detail, c.teamId); const lanes = laneRows(detail, c.teamId);
    const sum = match.teams.find((x) => x.teamId === c.teamId); const win = detail.players.find((p) => p.teamId === c.teamId)?.win;
    const notes: string[] = [];
    if (c.physPct >= 65) notes.push(t('md.comp.note.phys', { p: c.physPct })); else if (c.magicPct >= 65) notes.push(t('md.comp.note.magic', { p: c.magicPct })); else notes.push(t('md.comp.note.mixed', { phys: c.physPct, magic: c.magicPct }));
    notes.push(c.frontline === 0 ? t('md.comp.note.noFront') : t('md.comp.note.front', { n: c.frontline }));
    if (sum) notes.push(t('md.comp.note.result', { res: t(win ? 'hist.win' : 'hist.loss'), tw: sum.towers, dr: sum.dragons, ba: sum.barons }));
    return (
      <div className="mt-2 pt-2 border-t border-white/10 space-y-2" data-testid="md-comp-detail">
        <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px]" data-testid="md-comp-values">
          {compValues[c.teamId] !== null && compValues[c.teamId] !== undefined && <span><b className="text-lo-beige">{t('md.comp.value', { v: compValues[c.teamId]! })}</b></span>}
          {laneAverage(lanes) !== null && <span className="text-lo-silver">{t('md.comp.laneAvg', { v: laneAverage(lanes)! })}</span>}
          {plans[0] && <span className="text-lo-silver">{t('md.comp.bestPlan', { v: plans[0].score })}</span>}
        </div>
        <div><div className="text-[10px] uppercase text-lo-gold font-bold mb-0.5">{t('md.comp.read')}</div><ul className="text-[11px] text-lo-silver space-y-0.5">{notes.map((n, i) => <li key={i}>· {n}</li>)}</ul></div>
        {plans.length > 0 && <div><div className="text-[10px] uppercase text-lo-gold font-bold mb-0.5">{t('md.comp.plans')}</div>
          <div className="space-y-1">{plans.map((pl) => (
            <div key={pl.winCondition} className="text-[11px]"><div className="flex items-center gap-1.5 flex-wrap"><span className={`px-1.5 rounded border text-[9px] uppercase ${stCls[pl.status]}`}>{t(`md.comp.st.${pl.status}` as TranslationKey)}</span><b className="text-lo-beige">{t(`md.wc.${pl.winCondition}` as TranslationKey)}</b><span className="tabular-nums text-lo-silver">{Math.round(pl.score)}/100</span><span className="text-lo-silver/70">{pl.champions.slice(0, 4).join(', ')}</span></div>
              {locale === 'es' && pl.plan && <div className="text-lo-silver/80 pl-1">{pl.plan}{pl.status === 'WEAK' && pl.limitation ? ` (${pl.limitation})` : ''}</div>}</div>
          ))}</div></div>}
        {lanes.length > 0 && <div><div className="text-[10px] uppercase text-lo-gold font-bold mb-0.5">{t('md.comp.lanes')}</div>
          <div className="space-y-0.5">{lanes.map((l) => {
            const v = l.expected; const g = l.goldAt10;
            const real: 'Over' | 'Under' | null = v === null || g === null ? null : (v >= 55 && g < -300) || (v > 45 && v < 55 && g < -600) ? 'Under' : (v <= 45 && g > 300) || (v > 45 && v < 55 && g > 600) ? 'Over' : null;
            return (
              <div key={l.role} data-testid="md-lane-row" className="flex items-center gap-1.5 text-[11px]">
                <span className="w-8 text-lo-silver/70 text-[9px]">{l.role}</span><Champ dd={dd} p={l.mine} size={18} /><span className="text-lo-silver/60">vs</span><Champ dd={dd} p={l.opp} size={18} />
                <span className="text-lo-silver">{v !== null ? t('md.comp.laneExp', { v }) : '—'}</span>
                <span className={g === null ? 'text-lo-silver' : g > 0 ? 'text-emerald-300' : 'text-red-300'}>{g !== null ? t('md.comp.laneReal', { g: `${g > 0 ? '+' : ''}${k(g)}` }) : ''}</span>
                {real && <span className={real === 'Over' ? 'text-emerald-300' : 'text-red-300'}>· {t(real === 'Over' ? 'md.comp.laneOver' : 'md.comp.laneUnder')}</span>}
              </div>
            );
          })}</div></div>}
      </div>
    );
  };
  return (
    <div className="rounded-lg border border-white/10 bg-black/30 p-2.5 space-y-2" data-testid="md-comps">
      <div className="flex items-baseline justify-between"><div className="text-xs font-bold text-lo-gold uppercase">{t('md.comp.title')}</div><div className="text-[10px] text-lo-silver/70">{t('md.comp.hint')}</div></div>
      <div className="grid md:grid-cols-2 gap-2 items-start">
        {comps.map((c) => (
          <div key={c.teamId} className={`rounded border p-2 text-[11px] ${c.teamId === 100 ? 'border-sky-400/30' : 'border-red-400/30'}`}>
            <button type="button" data-testid={`md-comp-${c.teamId}`} onClick={() => setOpen((o) => ({ ...o, [c.teamId]: !o[c.teamId] }))} className="w-full text-left">
              <div className="flex items-center gap-1 mb-1"><b className={c.teamId === 100 ? 'text-sky-300' : 'text-red-300'}>{t(c.teamId === 100 ? 'md.side.100' : 'md.side.200')}</b>{c.teamId === myTeam && <span className="text-lo-gold text-[9px]">★</span>}
                <span className="flex gap-0.5 ml-1">{detail.players.filter((p) => p.teamId === c.teamId).map((p) => <Champ key={p.participantId} dd={dd} p={p} size={18} />)}</span><span className="ml-auto text-lo-silver/60">{open[c.teamId] ? '▲' : '▼'}</span></div>
              <div className="text-lo-beige/90">{Object.entries(c.classes).map(([k2, v]) => `${v} ${k2}`).join(' · ')}</div>
              <div className="text-lo-silver">{t('md.comp.dmg', { phys: c.physPct, magic: c.magicPct })}{c.truePct >= 3 ? ` · ${t('md.comp.true', { p: c.truePct })}` : ''} · {t('md.comp.front', { n: c.frontline })}{compValues[c.teamId] != null && <> · <b className="text-lo-beige">{t('md.comp.value', { v: compValues[c.teamId]! })}</b></>}</div>
            </button>
            {open[c.teamId] && detailOf(c)}
          </div>
        ))}
      </div>
      {mu && <div className="text-[11px] text-lo-silver">{t('md.comp.matchup', { v: mu.value })}</div>}
    </div>
  );
}

function SummaryTab({ match, detail, analysis, dd, onJump }: { match: PostGameMatchInput; detail: MatchDetail; analysis: PostGameAnalysis | null; dd: Ddragon; onJump: (sec: number) => void }) {
  const { t } = useTranslation();
  const maxDmg = Math.max(1, ...detail.players.map((p) => p.damageToChampions));
  const rankList = useMemo(() => rankPlayers(detail, match.durationSec), [detail, match.durationSec]);
  const ranks = useMemo(() => new Map(rankList.map((r) => [r.participantId, r] as [number, RankedPlayer])), [rankList]);
  const myTeam = detail.players.find((p) => p.participantId === match.myParticipantId)?.teamId ?? 100;
  const myTeamId = myTeam;
  const order: Array<100 | 200> = myTeam === 100 ? [100, 200] : [200, 100];
  const objRow = (tid: 100 | 200) => { const s = match.teams.find((x) => x.teamId === tid); return s ? `${s.towers} ${t('md.obj.towers')} · ${s.dragons} ${t('md.obj.dragons')} · ${s.barons} ${t('md.obj.barons')} · ${s.heralds} ${t('md.obj.heralds')} · ${s.voidgrubs} ${t('md.obj.grubs')}` : ''; };
  return (
    <div className="space-y-3" data-testid="md-summary">
      <div className="text-[11px] text-lo-silver" data-testid="md-side">{t(myTeamId === 100 ? 'md.side.100' : 'md.side.200')}</div>
      <div className="text-[10px] text-lo-silver/70">{t('md.rank.hint')}</div>
      {order.map((tid) => (
        <div key={tid} className="space-y-1">
          <Scoreboard detail={detail} myId={match.myParticipantId} dd={dd} team={tid} maxDmg={maxDmg} ranks={ranks} region={regionFromMatchId(match.matchId)} />
          <div className="text-[10px] text-lo-silver/80 px-1">{objRow(tid)}</div>
        </div>
      ))}
      <div className="flex gap-3 text-[10px] text-lo-silver/70"><span><span className="inline-block w-2 h-2 bg-orange-400 mr-1" />{t('md.dmg.phys')}</span><span><span className="inline-block w-2 h-2 bg-sky-400 mr-1" />{t('md.dmg.magic')}</span><span><span className="inline-block w-2 h-2 bg-white mr-1" />{t('md.dmg.true')}</span></div>
    </div>
  );
}

function AnalysisTab({ match, detail, analysis, dd, onJump }: { match: PostGameMatchInput; detail: MatchDetail; analysis: PostGameAnalysis | null; dd: Ddragon; onJump: (sec: number) => void }) {
  return (
    <div className="space-y-3" data-testid="md-analysis">
      <CoachBlock match={match} analysis={analysis} dd={dd} onJump={onJump} />
      <CompPanel match={match} detail={detail} dd={dd} />
    </div>
  );
}

function Tip({ children, tip, title }: { key?: Key; children: ReactNode; tip: string; title: string }) {
  return (
    <span className="relative group inline-block">
      {children}
      <span className="pointer-events-none hidden group-hover:block absolute z-30 left-1/2 -translate-x-1/2 bottom-full mb-1 w-56 rounded-lg border border-lo-gold/40 bg-[#10141b] p-2 text-left shadow-xl">
        <span className="block text-[11px] font-bold text-lo-gold">{title}</span>
        {tip && <span className="block text-[10px] text-lo-beige/90 mt-0.5 leading-snug">{tip}</span>}
      </span>
    </span>
  );
}

function SkillGrid({ order, championName, dd }: { order: number[]; championName: string; dd: Ddragon }) {
  const { t } = useTranslation();
  const skills = useChampionSkills(championName, dd.version);
  if (order.length === 0) return <div className="text-[11px] text-lo-silver/70">{t('md.noSkills')}</div>;
  const letters = ['Q', 'W', 'E', 'R'];
  const cols = Math.max(18, order.length);
  // Prioridad de maxeo: orden en que cada habilidad (Q/W/E) llega a 5 puntos.
  const count = (slot: number, upTo: number) => order.slice(0, upTo).filter((x) => x === slot).length;
  const prio = [1, 2, 3].map((slot) => ({ slot, at: Array.from({ length: order.length }, (_, i) => i + 1).find((lv) => count(slot, lv) >= 5) ?? 99, pts: count(slot, order.length) })).sort((a, b) => a.at - b.at || b.pts - a.pts);
  return (
    <div className="space-y-2" data-testid="md-skills">
      <div className="flex items-center gap-1.5 text-[11px] text-lo-silver">{t('md.skills.priority')}:
        {prio.map((p, i) => <span key={p.slot} className="flex items-center gap-1">{i > 0 && <span>›</span>}<span className="px-1.5 py-0.5 rounded bg-white/10 text-lo-gold font-bold">{letters[p.slot - 1]}</span></span>)}
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[640px] space-y-1">
          <div className="flex items-center gap-1"><span className="w-9 shrink-0" />{Array.from({ length: cols }, (_, i) => <span key={i} className="flex-1 text-center text-[10px] text-lo-silver/60">{i + 1}</span>)}</div>
          {letters.map((l, row) => {
            const sk = skills.find((x) => x.slot === l);
            return (
              <div key={l} className="flex items-center gap-1">
                <Tip title={sk ? `${l} · ${sk.name}` : l} tip={sk?.desc ?? ''}><span className="w-9 shrink-0 flex items-center gap-1">{sk ? <Img src={sk.icon} alt={sk.name} size={26} /> : <span className="text-lo-gold font-bold w-6 text-center">{l}</span>}</span></Tip>
                {Array.from({ length: cols }, (_, i) => (
                  <span key={i} className={`flex-1 h-6 rounded-sm grid place-items-center text-[11px] font-bold ${order[i] === row + 1 ? (row === 3 ? 'bg-amber-300/90 text-black' : 'bg-red-500/90 text-white') : 'bg-white/[0.05]'}`}>{order[i] === row + 1 ? l : ''}</span>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function RuneIcon({ dd, id, size, on }: { key?: Key; dd: Ddragon; id: number; size: number; on: boolean }) {
  return <Tip title={dd.runeName(id)} tip={dd.runeDesc(id)}><Img round src={dd.runeUrl(id)} alt={dd.runeName(id)} size={size} className={on ? 'border-lo-gold ring-2 ring-lo-gold/60' : 'opacity-30 grayscale'} /></Tip>;
}

function TreeColumn({ dd, tree, selected, rows }: { dd: Ddragon; tree: number; selected: number[]; rows: number[] }) {
  const all = dd.treeRows(tree);
  return (
    <div className="rounded-lg border border-white/10 bg-black/30 p-2 min-w-[150px]">
      <div className="flex items-center gap-1.5 mb-2"><Img round src={dd.treeUrl(tree)} alt={dd.treeName(tree)} size={20} /><span className="text-[11px] font-bold text-lo-gold uppercase">{dd.treeName(tree)}</span></div>
      <div className="space-y-2">{rows.map((r) => (
        <div key={r} className="flex justify-center gap-2">{all[r].map((o) => <RuneIcon key={o.id} dd={dd} id={o.id} size={r === 0 ? 38 : 30} on={selected.includes(o.id)} />)}</div>
      ))}</div>
    </div>
  );
}

function RunesBlock({ p, dd }: { p: MatchDetailPlayer; dd: Ddragon }) {
  const { t } = useTranslation();
  if (!p.perks) return <div className="text-[11px] text-lo-silver/70">{t('md.noRunes')}</div>;
  const sel = p.perks.selections;
  return (
    <div className="flex flex-wrap gap-3" data-testid="md-runes">
      <TreeColumn dd={dd} tree={p.perks.primaryStyle} selected={sel.slice(0, 4)} rows={[0, 1, 2, 3]} />
      <TreeColumn dd={dd} tree={p.perks.subStyle} selected={sel.slice(4, 6)} rows={[1, 2, 3]} />
      <div className="rounded-lg border border-white/10 bg-black/30 p-2 min-w-[120px]" data-testid="md-shards">
        <div className="text-[11px] font-bold text-lo-gold uppercase mb-2">{t('md.shards')}</div>
        <div className="space-y-2">{SHARD_ROWS.map((opts, ri) => (
          <div key={ri} className="flex justify-center gap-2">{opts.map((id) => (
            <Tip key={id} title={SHARDS[id].name} tip={SHARDS[id].desc}><Img round src={shardUrl(id)} alt={SHARDS[id].name} size={24} className={p.perks!.shards[ri] === id ? 'ring-2 ring-lo-gold/60 border-lo-gold' : 'opacity-30 grayscale'} /></Tip>
          ))}</div>
        ))}</div>
      </div>
    </div>
  );
}

function BuildTab({ match, detail, dd }: { match: PostGameMatchInput; detail: MatchDetail; dd: Ddragon }) {
  const { t } = useTranslation();
  const [pid, setPid] = useState(match.myParticipantId);
  const p = detail.players.find((x) => x.participantId === pid) ?? detail.players[0];
  const groups = useMemo(() => groupPurchases(detail.purchases, pid), [detail, pid]);
  const [relReady, setRelReady] = useState(false);
  useEffect(() => { let on = true; loadLadderRelations().then(() => on && setRelReady(true)); return () => { on = false; }; }, []);
  // Ítems que, en Diamante 4+, suben de prioridad contra el rival de línea de este jugador, y si los llevó.
  const vsOpp = useMemo(() => {
    if (!relReady) return null;
    const op = laneOpponent(detail, pid); const role = ROLE_MAP[p.role as string];
    if (!op || !role) return null;
    const ctx = ladderItemContext(p.championId as string, role, `el:${op.championId}`);
    if (!ctx || ctx.raw < 15) return null;
    const up = ctx.items.filter((i) => i.lift >= 0.08).sort((a, b) => b.lift - a.lift).slice(0, 5);
    return up.length ? { opp: champName(op), raw: ctx.raw, up: up.map((i) => ({ ...i, had: p.items.includes(i.id) })) } : null;
  }, [relReady, detail, pid, p]);
  return (
    <div className="space-y-3" data-testid="md-build">
      <div className="flex flex-wrap gap-1">{detail.players.map((x) => (
        <button key={x.participantId} type="button" data-testid="md-build-player" onClick={() => setPid(x.participantId)} className={`p-0.5 rounded border ${x.participantId === pid ? 'border-lo-gold' : 'border-white/10 opacity-70'}`}><Champ dd={dd} p={x} size={28} /></button>
      ))}</div>
      <div className="flex items-center gap-2 text-xs"><Champ dd={dd} p={p} size={32} /><b>{p.summonerName || champName(p)}</b><span className="text-lo-silver">{p.kills}/{p.deaths}/{p.assists}</span>
        <div className="flex gap-1 ml-2">{p.spells.map((s, i) => <Img key={i} src={dd.spellUrl(s)} alt={dd.spellName(s)} size={22} />)}</div></div>
      <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.build.skills')}</div><SkillGrid order={p.skillOrder} championName={p.championName} dd={dd} /></div>
      <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.build.items')}</div>
        {groups.length === 0 ? <div className="text-[11px] text-lo-silver/70">{t('md.noPurchases')}</div> : (
          <div className="flex flex-wrap items-center gap-y-2" data-testid="md-purchases">{groups.map((g) => (
            <div key={g.minute} className="flex items-center">
              <div className="flex flex-col items-center rounded-xl bg-white/[0.05] border border-white/10 px-2 py-1.5"><div className="flex gap-0.5">{g.items.map((it, i) => <ItemImg key={i} dd={dd} id={it.itemId} size={28} sold={it.sold} />)}</div><div className="text-[10px] text-lo-silver mt-1">{g.minute}m</div></div>
              <span className="px-1 text-lo-silver/50" aria-hidden="true">›</span>
            </div>
          ))}
            <div className="flex flex-col items-center rounded-xl border border-red-500/60 bg-red-500/5 px-2 py-1.5" data-testid="md-final-build"><div className="flex gap-0.5">{p.items.map((id, i) => <ItemImg key={i} dd={dd} id={id} size={28} />)}</div><div className="text-[10px] font-bold text-red-300 mt-1">{t('md.build.final')}</div></div>
          </div>
        )}
      </div>
      {vsOpp && (
        <div data-testid="md-build-vsopp"><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.build.vsOpp', { e: vsOpp.opp })}</div>
          <div className="flex flex-wrap gap-2">{vsOpp.up.map((i) => <div key={i.id} className={`flex items-center gap-1.5 rounded-lg border px-1.5 py-1 ${i.had ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-white/10 bg-white/[0.03]'}`}><ItemImg dd={dd} id={i.id} size={26} /><span className="text-[10px] leading-tight"><span className={i.had ? 'text-emerald-300 font-bold' : 'text-lo-silver'}>{i.had ? t('md.build.had') : t('md.build.hadNot')}</span><br /><span className="text-lo-silver/70">+{Math.round(i.lift * 100)}pp · {Math.round(i.pickRate * 100)}%</span></span></div>)}</div>
          <div className="text-[10px] text-lo-silver/60 mt-1">{t('md.build.vsOppNote', { n: vsOpp.raw })}</div></div>
      )}
      <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.build.runes')}</div><RunesBlock p={p} dd={dd} /></div>
    </div>
  );
}

type Metric = 'gold' | 'xp' | 'cs' | 'level' | 'wards' | 'teamLead' | 'laneGold' | 'laneXp' | 'laneCs';
type Preset = 'LANE' | 'ALLY' | 'ENEMY' | 'ALL' | 'CUSTOM';
const METRICS: Metric[] = ['gold', 'xp', 'cs', 'level', 'wards', 'teamLead', 'laneGold', 'laneXp', 'laneCs'];
const ALLY_COLORS = ['#38bdf8', '#22d3ee', '#818cf8', '#34d399', '#a78bfa'];
const ENEMY_COLORS = ['#f87171', '#fb923c', '#fbbf24', '#f472b6', '#e879f9'];

function ChartsTab({ match, detail, dd }: { match: PostGameMatchInput; detail: MatchDetail; dd: Ddragon }) {
  const { t } = useTranslation();
  const myId = match.myParticipantId;
  const me = detail.players.find((p) => p.participantId === myId)!;
  const opp = laneOpponent(detail, myId);
  const [metric, setMetric] = useState<Metric>('gold');
  const [preset, setPreset] = useState<Preset>('LANE');
  const [custom, setCustom] = useState<number[]>([myId]);
  const [showDeaths, setShowDeaths] = useState(true);
  const [showKills, setShowKills] = useState(true);
  const [showObjs, setShowObjs] = useState(false);
  const relative = metric === 'teamLead' || metric.startsWith('lane');
  const ids = useMemo(() => {
    const ally = detail.players.filter((p) => p.teamId === me.teamId).map((p) => p.participantId);
    const enemy = detail.players.filter((p) => p.teamId !== me.teamId).map((p) => p.participantId);
    switch (preset) { case 'LANE': return opp ? [myId, opp.participantId] : [myId]; case 'ALLY': return ally; case 'ENEMY': return enemy; case 'ALL': return [...ally, ...enemy]; default: return custom; }
  }, [preset, custom, detail, me.teamId, myId, opp]);
  const colorOf = (id: number) => { const p = detail.players.find((x) => x.participantId === id)!; const arr = p.teamId === me.teamId ? ALLY_COLORS : ENEMY_COLORS; const idx = detail.players.filter((x) => x.teamId === p.teamId).findIndex((x) => x.participantId === id); return id === myId ? '#fbbf24' : arr[idx % 5]; };
  const wardsOf = (id: number) => { const n = Math.ceil(match.durationSec / 60) + 1; const a = new Array(n).fill(0); for (const w of detail.wards) if (w.participantId === id && w.kind === 'PLACED') a[Math.min(n - 1, Math.floor(w.timestampMs / 60000))]++; let acc = 0; return a.map((v: number) => (acc += v)); };
  const lineFor = (id: number): number[] => {
    const sr = detail.series.find((s) => s.participantId === id);
    if (metric === 'wards') return wardsOf(id);
    return (metric === 'gold' ? sr?.gold : metric === 'xp' ? sr?.xp : metric === 'cs' ? sr?.cs : sr?.level) ?? [];
  };
  const series: LineSeries[] = useMemo(() => {
    if (metric === 'teamLead') return [{ id: 'tl', label: t('md.chart.teamGoldLbl'), color: GREEN, values: teamGoldDiff(detail, me.teamId) }];
    if (relative) { if (!opp) return []; const key = metric === 'laneGold' ? 'gold' : metric === 'laneXp' ? 'xp' : 'cs'; return [{ id: 'ld', label: `${champName(me)} − ${opp.championName}`, color: GOLD, values: seriesDiff(detail, myId, opp.participantId, key) }]; }
    return ids.map((id) => ({ id: String(id), label: (() => { const pp = detail.players.find((p) => p.participantId === id); return pp ? champName(pp) : '?'; })(), color: colorOf(id), values: lineFor(id), dashed: id !== myId && detail.players.find((p) => p.participantId === id)?.teamId === me.teamId }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metric, ids, detail, opp, me, myId, relative, t]);
  const markers: ChartMarker[] = useMemo(() => {
    const out: ChartMarker[] = [];
    for (const kl of detail.kills) {
      if (showDeaths && kl.victimId === myId) out.push({ minute: kl.timestampMs / 60000, color: '#f87171', label: `${fmtClock(kl.timestampMs / 1000)} ${t('md.feed.death')}` });
      if (showKills && kl.killerId === myId) out.push({ minute: kl.timestampMs / 60000, color: '#34d399', label: `${fmtClock(kl.timestampMs / 1000)} ${t('md.feed.kill')}` });
    }
    if (showObjs) for (const e of match.timeline?.events ?? []) if (e.type === 'ELITE_MONSTER_KILL') out.push({ minute: e.timestampMs / 60000, color: '#fbbf24', label: `${fmtClock(e.timestampMs / 1000)} ${e.monsterType}` });
    return out;
  }, [detail, showDeaths, showKills, showObjs, myId, match.timeline, t]);
  const fmt = metric === 'gold' || metric === 'xp' || metric === 'teamLead' || metric === 'laneGold' || metric === 'laneXp' ? (relative ? sign : k) : undefined;
  const hasSeries = detail.series.length > 0 && (detail.series[0].gold.length ?? 0) > 1;
  if (!hasSeries) return <div className="text-xs text-lo-silver" data-testid="md-charts">{t('md.noSeries')}</div>;
  const chip = (on: boolean) => `px-2 py-0.5 rounded border text-[10px] uppercase ${on ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver'}`;
  return (
    <div className="space-y-3" data-testid="md-charts">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-white/10 bg-black/30 p-2">
        <label className="flex items-center gap-1.5 text-[11px] text-lo-silver">{t('md.chart.metric')}
          <select data-testid="md-chart-metric" value={metric} onChange={(e) => setMetric(e.target.value as Metric)} className="bg-black/60 border border-white/20 rounded px-1 py-0.5 text-[11px] text-lo-beige">
            {METRICS.map((m) => <option key={m} value={m}>{t(`md.chart.m.${m}` as TranslationKey)}</option>)}
          </select>
        </label>
        {!relative && (
          <div className="flex flex-wrap items-center gap-1" data-testid="md-chart-presets">
            {(['LANE', 'ALLY', 'ENEMY', 'ALL', 'CUSTOM'] as Preset[]).map((pr) => <button key={pr} type="button" data-testid={`md-chart-preset-${pr}`} onClick={() => { if (pr === 'CUSTOM') setCustom(ids); setPreset(pr); }} className={chip(preset === pr)}>{t(`md.chart.p.${pr}` as TranslationKey)}</button>)}
          </div>
        )}
        <div className="flex gap-1">
          <button type="button" data-testid="md-chart-deaths" onClick={() => setShowDeaths((v) => !v)} className={chip(showDeaths)}>{t('md.chart.mk.deaths')}</button>
          <button type="button" onClick={() => setShowKills((v) => !v)} className={chip(showKills)}>{t('md.chart.mk.kills')}</button>
          <button type="button" onClick={() => setShowObjs((v) => !v)} className={chip(showObjs)}>{t('md.chart.mk.objs')}</button>
        </div>
      </div>
      {!relative && preset === 'CUSTOM' && (
        <div className="flex flex-wrap gap-1" data-testid="md-chart-players">{detail.players.map((p) => { const on = custom.includes(p.participantId); return (
          <button key={p.participantId} type="button" onClick={() => setCustom(on ? custom.filter((x) => x !== p.participantId) : [...custom, p.participantId])} className={`p-0.5 rounded border ${on ? 'border-lo-gold' : 'border-white/10 opacity-50'}`}><Champ dd={dd} p={p} size={26} /></button>
        ); })}</div>
      )}
      <div className="rounded-lg border border-white/10 bg-black/30 p-2">
        <div className="text-xs font-bold text-lo-gold uppercase mb-1">{t(`md.chart.m.${metric}` as TranslationKey)}</div>
        {series.length ? <LineChart testId="md-chart-main" height={260} zeroLine={relative} fmt={fmt} series={series} markers={markers} /> : <div className="text-xs text-lo-silver">{t('md.noOpponent')}</div>}
      </div>
    </div>
  );
}

function LaneTab({ match, detail, dd, analysis, onJump }: { match: PostGameMatchInput; detail: MatchDetail; dd: Ddragon; analysis: PostGameAnalysis | null; onJump: (sec: number) => void }) {
  const { t } = useTranslation();
  const me = detail.players.find((p) => p.participantId === match.myParticipantId)!;
  const op = laneOpponent(detail, me.participantId);
  const feed = useMemo(() => buildFeed(match, analysis, me.participantId), [match, analysis, me.participantId]);
  const duels = myDuels(feed, me.participantId, detail);
  const [relReady, setRelReady] = useState(false);
  useEffect(() => { let on = true; loadLadderRelations().then(() => on && setRelReady(true)); return () => { on = false; }; }, []);
  const master = relReady && op ? ladderVs(me.championId as string, ROLE_MAP[me.role as string], op.championId as string, ROLE_MAP[me.role as string]) : null;
  if (!op) return <div className="text-xs text-lo-silver" data-testid="md-lane">{t('md.noOpponent')}</div>;
  const at = (min: number, key: 'gold' | 'cs' | 'xp') => { const a = detail.series.find((s) => s.participantId === me.participantId)?.[key]?.[min]; const b = detail.series.find((s) => s.participantId === op.participantId)?.[key]?.[min]; return a === undefined || b === undefined ? null : { a, b }; };
  const rows: Array<[string, number, number, ((n: number) => string)?, boolean?]> = [
    [t('hist.kda'), kdaOf(me), kdaOf(op)], ['K', me.kills, op.kills], ['D', me.deaths, op.deaths, undefined, true], ['A', me.assists, op.assists],
    ['CS', me.cs, op.cs], ['CS/min', me.csPerMin, op.csPerMin], [t('md.gold'), me.goldEarned, op.goldEarned, k], [t('md.col.damage'), me.damageToChampions, op.damageToChampions, k],
    [t('md.dmgTaken'), me.damageTaken, op.damageTaken, k, true], [t('md.col.vision'), me.visionScore, op.visionScore], [t('md.wardsPlaced'), me.wardsPlaced, op.wardsPlaced], [t('md.wardsKilled'), me.wardsKilled, op.wardsKilled],
    [t('md.solo'), me.soloKills, op.soloKills], [t('md.col.level'), me.level, op.level],
  ];
  return (
    <div className="space-y-3" data-testid="md-lane">
      <div className="flex items-center justify-center gap-4"><div className="text-center"><Champ dd={dd} p={me} size={44} /><div className="text-[11px] text-lo-gold font-bold">{champName(me)}</div></div><div className="text-lo-silver text-xs">{t('md.vs')} · {me.role}</div><div className="text-center"><Champ dd={dd} p={op} size={44} /><div className="text-[11px] text-red-300 font-bold">{champName(op)}</div></div></div>
      {master && master.raw >= 10 && (
        <div className="max-w-xl mx-auto text-[11px] text-lo-silver text-center" data-testid="md-lane-master">
          {t('md.lane.master', { wr: Math.round(master.winRate * 100), n: master.raw, gd: `${(master.goldDiff ?? 0) > 0 ? '+' : ''}${master.goldDiff ?? 0}`, xd: `${(master.xpDiff ?? 0) > 0 ? '+' : ''}${master.xpDiff ?? 0}`, cd: `${(master.csDiff ?? 0) > 0 ? '+' : ''}${master.csDiff ?? 0}` })}
        </div>
      )}
      <div className="space-y-1.5 max-w-xl mx-auto">{rows.map(([l, a, b, f, low]) => <VsBar key={l} label={l} mine={a} other={b} fmt={f} lowerIsBetter={low} />)}</div>
      <div>
        <div className="text-xs font-bold text-lo-gold uppercase">{t('md.lane.title', { champ: champName(op) })}</div>
        <div className="text-[10px] text-lo-silver/70 mb-1">{t('md.lane.legend')}</div>
        <table className="text-[11px] w-full max-w-xl" data-testid="md-checkpoints"><thead><tr className="text-lo-silver/70 text-left"><th className="w-10">{t('md.lane.min')}</th><th>{t('md.gold')}</th><th>CS</th><th>XP</th><th>{t('md.lane.lvl')}</th></tr></thead>
          <tbody>{(() => {
            const goldLen = Math.min(detail.series.find((q) => q.participantId === me.participantId)?.gold?.length ?? 0, detail.series.find((q) => q.participantId === op.participantId)?.gold?.length ?? 0);
            let last = goldLen - 1; while (last > 0 && !at(last, 'gold')) last--;
            const mins: number[] = []; for (let m = 5; m <= last; m += 5) mins.push(m);
            if (last > 0 && !mins.includes(last)) mins.push(last);
            return mins;
          })().filter((m) => at(m, 'gold')).map((m) => {
            const g = at(m, 'gold')!; const c = at(m, 'cs')!; const x = at(m, 'xp')!;
            const lv = (pid: number) => detail.series.find((q) => q.participantId === pid)?.level?.[m];
            const la = lv(me.participantId); const lb = lv(op.participantId);
            const cell = (d: number, f: (n: number) => string) => <td className={`tabular-nums ${d > 0 ? 'text-emerald-300' : d < 0 ? 'text-red-300' : ''}`}>{d > 0 ? '+' : ''}{f(d)}</td>;
            const gd = g.a - g.b;
            return <tr key={m} className="border-t border-white/5"><td className="py-0.5">{m}'</td>
              <td className="pr-3"><div className="flex items-center gap-1.5"><span className={`w-12 tabular-nums ${gd > 0 ? 'text-emerald-300' : gd < 0 ? 'text-red-300' : ''}`}>{gd > 0 ? '+' : ''}{k(gd)}</span>
                <div className="relative w-24 h-1.5 bg-white/10 rounded"><div className="absolute top-0 h-full w-px bg-white/30" style={{ left: '50%' }} /><div className={`absolute top-0 h-full rounded ${gd >= 0 ? 'bg-emerald-400' : 'bg-red-400'}`} style={gd >= 0 ? { left: '50%', width: `${Math.min(50, (gd / 3000) * 50)}%` } : { right: '50%', width: `${Math.min(50, (-gd / 3000) * 50)}%` }} /></div></div></td>
              {cell(c.a - c.b, (n) => String(n))}{cell(x.a - x.b, k)}
              {la !== undefined && lb !== undefined ? cell(la - lb, (n) => String(n)) : <td>—</td>}</tr>;
          })}</tbody></table>
      </div>
      <div data-testid="md-duels">
        <div className="flex items-baseline gap-2"><div className="text-xs font-bold text-lo-gold uppercase">{t('md.duels')}</div>{duels.length > 0 && <span className="text-[11px] text-lo-silver">{t('md.duels.sum', { w: duels.filter((d) => d.won).length, l: duels.filter((d) => !d.won).length })}</span>}</div>
        <div className="text-[10px] text-lo-silver/70 mb-1">{t('md.duels.note')}</div>
        {duels.length === 0 ? <div className="text-[11px] text-lo-silver/70">{t('md.noDuels')}</div> : (
          <div className="space-y-1">{duels.map((d, i) => { const o = detail.players.find((p) => p.participantId === d.otherId);
            const lead = (d.lvlMe !== undefined && d.lvlOther !== undefined ? d.lvlMe - d.lvlOther : 0) !== 0 ? (d.lvlMe! - d.lvlOther!) : (d.goldDiff ?? 0) > 400 ? 1 : (d.goldDiff ?? 0) < -400 ? -1 : 0;
            const verdict = t(`md.duel.v.${d.won ? 'won' : 'lost'}${lead > 0 ? 'Ahead' : lead < 0 ? 'Behind' : 'Even'}` as TranslationKey);
            return (
            <div key={i} data-testid="md-duel" className={`rounded border px-2 py-1 text-[11px] ${d.won ? 'border-emerald-400/30' : 'border-red-400/30'}`}>
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" onClick={() => onJump(d.sec)} className="px-1.5 rounded border border-lo-gold/40 text-lo-gold text-[10px]">▶ {fmtClock(d.sec)}</button>
                {o && <><Champ dd={dd} p={o} size={20} /><span className="text-lo-beige">{champName(o)}</span></>}
                <span className={`px-1.5 rounded text-[10px] font-bold ${d.won ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>{t(d.won ? 'md.duelWon' : 'md.duelLost')}</span>
                {d.lvlMe !== undefined && d.lvlOther !== undefined && <span className="text-lo-silver">{t('md.duel.lvl', { a: d.lvlMe, b: d.lvlOther })}</span>}
                {d.goldDiff !== undefined && <span className="text-lo-silver">{t('md.duel.gold', { g: `${d.goldDiff > 0 ? '+' : ''}${k(d.goldDiff)}` })}</span>}
                {d.zone && <span className="px-1 rounded border border-white/15 text-[9px] text-lo-silver">{t(`md.spot.${d.zone.kind}` as TranslationKey, { who: t(d.zone.ally ? 'md.who.ALLY' : 'md.who.ENEMY'), side: t(`md.sideName.${d.zone.side ?? 100}` as TranslationKey) })}</span>}
              </div>
              <div className="text-[10px] text-lo-silver/80 mt-0.5">{verdict}</div>
            </div>); })}</div>
        )}
      </div>
    </div>
  );
}

type FeedFilter = 'ALL' | 'MINE' | 'KILLS' | 'OBJ';
function TimelineTab({ match, detail, analysis, dd, focusSec }: { match: PostGameMatchInput; detail: MatchDetail; analysis: PostGameAnalysis | null; dd: Ddragon; focusSec: number | null }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<FeedFilter>(focusSec !== null ? 'MINE' : 'ALL');
  const [openFights, setOpenFights] = useState<Set<number>>(new Set());
  const feed = useMemo(() => buildFeed(match, analysis, match.myParticipantId), [match, analysis]);
  const myTeam = detail.players.find((p) => p.participantId === match.myParticipantId)?.teamId;
  const pl = (id?: number) => detail.players.find((p) => p.participantId === id);
  const nm = (id?: number) => { const q = pl(id); return q ? champName(q) : '?'; };
  const isKillKind = (f: FeedItem) => f.kind === 'KILL' || f.kind === 'DEATH' || f.kind === 'ASSIST' || f.kind === 'OTHER_KILL';
  const passes = (f: FeedItem) => filter === 'ALL' || (filter === 'MINE' && f.mine) || (filter === 'KILLS' && isKillKind(f)) || (filter === 'OBJ' && (f.kind === 'TOWER' || f.kind === 'ELITE'));
  const rows = useMemo(() => groupFights(feed, myTeam, (id) => detail.players.find((p) => p.participantId === id)?.teamId), [feed, myTeam, detail]);
  const shown = rows.filter((r) => ('items' in r ? r.items.some(passes) : passes(r)));
  const sentence = (f: FeedItem) => {
    const others = (f.assistingIds ?? []).map(nm).join(', ');
    if (f.kind === 'KILL') return others ? t('md.feed.s.killYouAssist', { victim: nm(f.victimId), with: others }) : t('md.feed.s.killYou', { victim: nm(f.victimId) });
    if (f.kind === 'ASSIST') return t('md.feed.s.assistYou', { victim: nm(f.victimId), killer: nm(f.killerId) });
    if (f.kind === 'DEATH') return others ? t('md.feed.s.deathYouWith', { killer: nm(f.killerId), with: others }) : t('md.feed.s.deathYou', { killer: nm(f.killerId) });
    return others ? t('md.feed.s.killWith', { killer: nm(f.killerId), victim: nm(f.victimId), with: others }) : t('md.feed.s.kill', { killer: nm(f.killerId), victim: nm(f.victimId) });
  };
  const deathLine = (f: FeedItem) => {
    const c = f.death?.ctx; if (!c) return '';
    if (c.kind === 'TRADED' && c.tradedFor) return t('md.feed.ctx.TRADED', { who: nm(c.tradedFor.victimId), s: Math.abs(c.tradedFor.sec - f.sec), rel: t(c.tradedFor.before ? 'md.feed.rel.before' : 'md.feed.rel.after') });
    if (c.kind === 'GANK') return t('md.feed.ctx.GANK', { who: nm(c.jungleId) });
    if (c.kind === 'OUTNUMBERED') return t('md.feed.ctx.OUTNUMBERED', { n: c.attackers });
    return t(`md.feed.ctx.${c.kind}` as TranslationKey, { n: c.attackers });
  };
  const KillRow = ({ f, nested = false }: { key?: Key; f: FeedItem; nested?: boolean }) => {
    const killer = pl(f.killerId); const victim = pl(f.victimId);
    const hot = focusSec !== null && Math.abs(f.sec - focusSec) <= 8;
    const color = hot ? 'border-lo-gold bg-lo-gold/10' : f.kind === 'DEATH' ? 'border-red-400/50' : f.kind === 'KILL' || f.kind === 'ASSIST' ? 'border-emerald-400/50' : 'border-white/10';
    return (
      <div data-testid="md-feed-row" className={`rounded border ${color} bg-black/25 px-2 py-1 text-[11px] ${nested ? 'ml-4' : ''}`}>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="w-10 text-lo-silver tabular-nums">{fmtClock(f.sec)}</span>
          {killer && victim && <><Champ dd={dd} p={killer} size={22} /><span className="text-lo-silver">→</span><Champ dd={dd} p={victim} size={22} /></>}
          <span className={`flex-1 min-w-[180px] ${f.kind === 'DEATH' ? 'text-red-300 font-bold' : f.kind === 'KILL' ? 'text-emerald-300 font-bold' : 'text-lo-beige'}`}>{sentence(f)}</span>
          {f.kind === 'DEATH' && f.death && <span className="px-1 rounded bg-red-500/15 text-red-300 text-[9px] whitespace-nowrap">{t('md.feed.cnt', { n: f.death.attackers })}</span>}
          {f.tag && <span title={t(`md.legend.${f.tag}.s` as TranslationKey)} className="px-1 rounded bg-white/10 text-[9px] uppercase whitespace-nowrap">{t(`md.tag.${f.tag}.full` as TranslationKey)}</span>}
          {f.zone && <span className="px-1 rounded border border-white/15 text-[9px] text-lo-silver whitespace-nowrap">{t(`md.spot.${f.zone.kind}` as TranslationKey, { who: t(f.zone.ally ? 'md.who.ALLY' : 'md.who.ENEMY'), side: t(`md.sideName.${f.zone.side ?? 100}` as TranslationKey) })}</span>}
        </div>
        {f.kind === 'DEATH' && f.death && <div className="pl-12 text-[10px] text-lo-silver/90">{deathLine(f)}{f.death.consequences.length > 0 ? ` · ${f.death.consequences.join(' · ')}` : ''}</div>}
      </div>
    );
  };
  const towerText = (raw: string) => { const [lane = '', type = ''] = raw.split(' '); const l = lane.includes('TOP') ? 'TOP' : lane.includes('MID') ? 'MID' : lane.includes('BOT') ? 'BOT' : 'OTHER'; const ty = ['OUTER_TURRET', 'INNER_TURRET', 'BASE_TURRET', 'NEXUS_TURRET'].includes(type) ? type : 'OTHER'; return `${t(`md.tower.lane.${l}` as TranslationKey)} · ${t(`md.tower.type.${ty}` as TranslationKey)}`; };
  const eliteText = (e?: string) => t(`vod.elite.${['DRAGON', 'BARON_NASHOR', 'RIFTHERALD', 'HORDE', 'ATAKHAN'].includes(e ?? '') ? e : 'OTHER'}` as TranslationKey);
  const ObjRow = ({ f }: { key?: Key; f: FeedItem }) => (
    <div data-testid="md-feed-row" className={`rounded border ${f.mine ? 'border-lo-gold/40' : 'border-white/10'} bg-black/25 px-2 py-1 text-[11px] flex items-center gap-2`}>
      <span className="w-10 text-lo-silver tabular-nums">{fmtClock(f.sec)}</span>
      <span className="flex-1 text-lo-beige">{f.kind === 'TOWER' ? `${t(f.towerLost ? 'md.feed.towerLost' : 'md.feed.towerTaken')} ${towerText(f.text)}` : `${t(f.mine ? 'md.feed.eliteTaken' : 'md.feed.eliteLost')} ${eliteText(f.elite)}`}</span>
    </div>
  );
  return (
    <div className="space-y-2" data-testid="md-timeline">
      <div className="flex gap-1 items-center">{(['ALL', 'MINE', 'KILLS', 'OBJ'] as FeedFilter[]).map((fl) => <button key={fl} type="button" data-testid={`md-feed-${fl}`} onClick={() => setFilter(fl)} className={`px-2 py-0.5 rounded border text-[10px] uppercase ${filter === fl ? 'border-lo-gold text-lo-gold' : 'border-white/15 text-lo-silver'}`}>{t(`md.filter.${fl}` as TranslationKey)}</button>)}</div>
      <details className="rounded-lg border border-white/10 bg-black/20 p-2 text-[10px] text-lo-silver" data-testid="md-legend"><summary className="cursor-pointer text-lo-beige">{t('md.feed.help')}</summary>
        <div className="mt-1 space-y-0.5">{(['DUEL', 'GANK', 'NUMBERS', 'TEAMFIGHT'] as const).map((tg) => <div key={tg}>{t(`md.legend.${tg}.s` as TranslationKey)}</div>)}</div></details>
      <div className="space-y-1">
        {shown.map((r, i) => {
          if (!('items' in r)) return r.kind === 'TOWER' || r.kind === 'ELITE' ? <ObjRow key={i} f={r} /> : <KillRow key={i} f={r} />;
          const isOpen = openFights.has(r.sec) || (focusSec !== null && focusSec >= r.sec - 8 && focusSec <= r.endSec + 8);
          return (
            <div key={i} className="space-y-1" data-testid="md-fight">
              <button type="button" onClick={() => setOpenFights((prev) => { const n = new Set(prev); if (n.has(r.sec)) n.delete(r.sec); else n.add(r.sec); return n; })}
                className={`w-full text-left rounded border bg-black/25 px-2 py-1 text-[11px] flex items-center gap-2 ${r.mine ? 'border-amber-400/50' : 'border-white/15'}`}>
                <span className="w-10 text-lo-silver tabular-nums">{fmtClock(r.sec)}</span>
                <span className="font-bold text-amber-300">⚔ {t('md.feed.fight')}</span>
                <span className="text-lo-beige flex-1">{t('md.feed.fightSum', { n: r.items.length, a: r.forMe, b: r.againstMe })}{r.mine ? ` · ${t('md.feed.fightMine')}` : ''}</span>
                <span className="text-lo-silver/70 text-[10px]">{isOpen ? t('md.feed.fightClose') : t('md.feed.fightOpen')}</span>
              </button>
              {isOpen && r.items.map((f, j) => <KillRow key={j} f={f} nested />)}
            </div>
          );
        })}
        {shown.length === 0 && <div className="text-xs text-lo-silver">—</div>}
      </div>
    </div>
  );
}

export function MatchDetailView({ match, analysis }: { match: PostGameMatchInput; analysis: PostGameAnalysis | null }) {
  const { t } = useTranslation();
  const dd = useDdragon();
  const [tab, setTab] = useState<SubTab>('summary');
  const [focusSec, setFocusSec] = useState<number | null>(null);
  const detail = match.detail;
  if (!detail) return <div className="text-xs text-lo-silver" data-testid="md-nodetail">{t('md.noDetail')}</div>;
  return (
    <div className="space-y-3" data-testid="match-detail">
      <div className="flex gap-1 border-b border-white/10 overflow-x-auto">{SUBTABS.map((s) => <button key={s} type="button" data-testid={`md-tab-${s}`} onClick={() => { if (s !== 'timeline') setFocusSec(null); setTab(s); }} className={`px-3 py-1.5 text-xs font-bold uppercase whitespace-nowrap ${tab === s ? 'text-lo-gold border-b-2 border-lo-gold' : 'text-lo-silver'}`}>{t(`md.tab.${s}` as TranslationKey)}</button>)}</div>
      {tab === 'summary' && <SummaryTab match={match} detail={detail} analysis={analysis} dd={dd} onJump={(sec) => { setFocusSec(sec); setTab('timeline'); }} />}
      {tab === 'analysis' && <AnalysisTab match={match} detail={detail} analysis={analysis} dd={dd} onJump={(sec) => { setFocusSec(sec); setTab('timeline'); }} />}
      {tab === 'build' && <BuildTab match={match} detail={detail} dd={dd} />}
      {tab === 'charts' && <ChartsTab match={match} detail={detail} dd={dd} />}
      {tab === 'lane' && <LaneTab match={match} detail={detail} dd={dd} analysis={analysis} onJump={(sec) => { setFocusSec(sec); setTab('timeline'); }} />}
      {tab === 'timeline' && <TimelineTab match={match} detail={detail} analysis={analysis} dd={dd} focusSec={focusSec} />}
    </div>
  );
}
