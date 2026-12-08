import { useMemo, useState, type Key } from 'react';
import { useTranslation, type TranslationKey } from '../../i18n';
import type { PostGameAnalysis, PostGameMatchInput } from '../postGame';
import type { MatchDetail, MatchDetailPlayer } from '../matchDetailTypes';
import { buildFeed, fmtClock, groupPurchases, laneOpponent, myDuels, seriesDiff, teamGoldDiff, type FeedItem } from './matchDetailModel';
import { DamageBar, LineChart, VsBar } from './charts';
import { useDdragon, type Ddragon } from './useDdragon';

type SubTab = 'summary' | 'build' | 'charts' | 'lane' | 'timeline';
const SUBTABS: SubTab[] = ['summary', 'build', 'charts', 'lane', 'timeline'];
const BLUE = '#38bdf8'; const RED = '#f87171'; const GOLD = '#fbbf24'; const GREEN = '#34d399';
const k = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n)));
const sign = (n: number) => `${n > 0 ? '+' : ''}${k(n)}`;
const kdaOf = (p: MatchDetailPlayer) => Math.round(((p.kills + p.assists) / Math.max(1, p.deaths)) * 100) / 100;

function Img({ src, alt, size, round = false, className = '' }: { key?: Key; src: string | null; alt: string; size: number; round?: boolean; className?: string }) {
  return src
    ? <img src={src} alt={alt} title={alt} width={size} height={size} draggable={false} className={`${round ? 'rounded-full' : 'rounded'} border border-white/15 ${className}`} />
    : <div title={alt} style={{ width: size, height: size }} className={`${round ? 'rounded-full' : 'rounded'} bg-white/8 border border-white/10 ${className}`} />;
}
const Champ = ({ dd, p, size = 28 }: { key?: Key; dd: Ddragon; p: Pick<MatchDetailPlayer, 'championName'>; size?: number }) => <Img src={dd.champUrl(p.championName)} alt={p.championName} size={size} />;
const ItemImg = ({ dd, id, size = 24, sold = false }: { key?: Key; dd: Ddragon; id: number; size?: number; sold?: boolean }) => id > 0 ? <Img src={dd.itemUrl(id)} alt={dd.itemName(id)} size={size} className={sold ? 'opacity-40 grayscale' : ''} /> : <div style={{ width: size, height: size }} className="rounded bg-black/40 border border-white/10" />;

function Scoreboard({ detail, myId, dd, team, maxDmg }: { detail: MatchDetail; myId: number; dd: Ddragon; team: 100 | 200; maxDmg: number }) {
  const { t } = useTranslation();
  const ps = detail.players.filter((p) => p.teamId === team);
  const win = ps[0]?.win;
  return (
    <div className={`rounded-lg border ${win ? 'border-emerald-400/30' : 'border-red-400/30'} bg-black/30 overflow-x-auto`} data-testid={`md-team-${team}`}>
      <div className={`px-2 py-1 text-[11px] font-bold uppercase ${win ? 'text-emerald-300' : 'text-red-300'}`}>{t(win ? 'hist.win' : 'hist.loss')} · {ps.reduce((a, p) => a + p.kills, 0)} / {ps.reduce((a, p) => a + p.deaths, 0)} / {ps.reduce((a, p) => a + p.assists, 0)} · {k(ps.reduce((a, p) => a + p.goldEarned, 0))} {t('md.gold')}</div>
      <table className="w-full text-[11px] min-w-[640px]">
        <thead><tr className="text-lo-silver/70 text-left"><th className="px-2">{t('md.col.player')}</th><th>{t('hist.kda')}</th><th>KP</th><th className="w-28">{t('md.col.damage')}</th><th>CS</th><th>{t('md.col.vision')}</th><th>{t('md.col.items')}</th></tr></thead>
        <tbody>
          {ps.map((p) => (
            <tr key={p.participantId} data-testid="md-row" className={`border-t border-white/5 ${p.participantId === myId ? 'bg-lo-gold/10' : ''}`}>
              <td className="px-2 py-1"><div className="flex items-center gap-1.5">
                <Champ dd={dd} p={p} size={30} />
                <div className="flex flex-col gap-0.5"><Img src={dd.spellUrl(p.spells[0])} alt={dd.spellName(p.spells[0])} size={13} /><Img src={dd.spellUrl(p.spells[1])} alt={dd.spellName(p.spells[1])} size={13} /></div>
                {p.perks && <div className="flex flex-col gap-0.5 items-center"><Img round src={dd.runeUrl(p.perks.selections[0])} alt={dd.runeName(p.perks.selections[0])} size={15} /><Img round src={dd.runeUrl(p.perks.selections[4] ?? 0)} alt={dd.runeName(p.perks.selections[4] ?? 0)} size={11} /></div>}
                <div className="min-w-0"><div className={`truncate max-w-[110px] ${p.participantId === myId ? 'text-lo-gold font-bold' : 'text-lo-beige'}`}>{p.summonerName || p.championName}</div><div className="text-[10px] text-lo-silver/70">{p.championName} · {t('md.lvl', { n: p.level })}</div></div>
              </div></td>
              <td><div className="font-bold">{p.kills}/{p.deaths}/{p.assists}</div><div className="text-[10px] text-lo-silver/70">{kdaOf(p)}:1</div></td>
              <td>{Math.round(p.killParticipation * 100)}%</td>
              <td><div className="text-[10px]">{k(p.damageToChampions)}</div><DamageBar physical={p.damagePhysical} magic={p.damageMagic} trueD={p.damageTrue} max={maxDmg} /></td>
              <td>{p.cs}<div className="text-[10px] text-lo-silver/70">{p.csPerMin}/m</div></td>
              <td>{p.visionScore}<div className="text-[10px] text-lo-silver/70">{p.wardsPlaced}/{p.wardsKilled}/{p.controlWards}</div></td>
              <td><div className="flex gap-0.5">{p.items.map((id, i) => <ItemImg key={i} dd={dd} id={id} size={22} />)}</div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AnalysisBlock({ a }: { a: PostGameAnalysis }) {
  const { t } = useTranslation();
  return (
    <div className="grid md:grid-cols-3 gap-2" data-testid="md-analysis">
      {[['hist.mistakes', 'text-amber-300', a.keyMistakes.slice(0, 4).map((m) => `${m.title}${m.timestampLabel ? ` (${m.timestampLabel})` : ''}`)],
        ['hist.strengths', 'text-emerald-300', a.keyStrengths.slice(0, 3).map((m) => m.title)],
        ['hist.priorities', 'text-lo-gold', a.topActionablePriority.slice(0, 3).map((p) => p.nextGameAction)]].map(([key, cls, lines]) => (
        <div key={key as string} className="rounded-lg border border-white/10 bg-black/30 p-2 text-[11px] space-y-1">
          <div className={`font-bold uppercase text-[10px] ${cls}`}>{t(key as TranslationKey)}</div>
          {(lines as string[]).length ? (lines as string[]).map((l, i) => <div key={i} className="text-lo-beige/90">• {l}</div>) : <div className="text-lo-silver/60">—</div>}
        </div>
      ))}
    </div>
  );
}

function SummaryTab({ match, detail, analysis, dd }: { match: PostGameMatchInput; detail: MatchDetail; analysis: PostGameAnalysis | null; dd: Ddragon }) {
  const { t } = useTranslation();
  const maxDmg = Math.max(1, ...detail.players.map((p) => p.damageToChampions));
  const myTeam = detail.players.find((p) => p.participantId === match.myParticipantId)?.teamId ?? 100;
  const order: Array<100 | 200> = myTeam === 100 ? [100, 200] : [200, 100];
  const objRow = (tid: 100 | 200) => { const s = match.teams.find((x) => x.teamId === tid); return s ? `${s.towers} ${t('md.obj.towers')} · ${s.dragons} ${t('md.obj.dragons')} · ${s.barons} ${t('md.obj.barons')} · ${s.heralds} ${t('md.obj.heralds')} · ${s.voidgrubs} ${t('md.obj.grubs')}` : ''; };
  return (
    <div className="space-y-3" data-testid="md-summary">
      {analysis && <AnalysisBlock a={analysis} />}
      {order.map((tid) => (
        <div key={tid} className="space-y-1">
          <Scoreboard detail={detail} myId={match.myParticipantId} dd={dd} team={tid} maxDmg={maxDmg} />
          <div className="text-[10px] text-lo-silver/80 px-1">{objRow(tid)}</div>
        </div>
      ))}
      <div className="flex gap-3 text-[10px] text-lo-silver/70"><span><span className="inline-block w-2 h-2 bg-orange-400 mr-1" />{t('md.dmg.phys')}</span><span><span className="inline-block w-2 h-2 bg-sky-400 mr-1" />{t('md.dmg.magic')}</span><span><span className="inline-block w-2 h-2 bg-white mr-1" />{t('md.dmg.true')}</span></div>
    </div>
  );
}

function SkillGrid({ order }: { order: number[] }) {
  const { t } = useTranslation();
  if (order.length === 0) return <div className="text-[11px] text-lo-silver/70">{t('md.noSkills')}</div>;
  const letters = ['Q', 'W', 'E', 'R'];
  return (
    <div className="overflow-x-auto" data-testid="md-skills">
      <table className="text-[10px]"><tbody>
        {letters.map((l, row) => (
          <tr key={l}><td className="pr-2 font-bold text-lo-gold">{l}</td>{Array.from({ length: Math.max(18, order.length) }, (_, i) => (
            <td key={i} className={`w-5 h-5 text-center border border-white/10 ${order[i] === row + 1 ? (row === 3 ? 'bg-lo-gold/70 text-black font-bold' : 'bg-sky-400/50 text-white font-bold') : ''}`}>{order[i] === row + 1 ? i + 1 : ''}</td>
          ))}</tr>
        ))}
        <tr><td />{Array.from({ length: Math.max(18, order.length) }, (_, i) => <td key={i} className="text-center text-lo-silver/50">{order[i] ? letters[order[i] - 1] : ''}</td>)}</tr>
      </tbody></table>
      <div className="text-[11px] text-lo-beige mt-1 tracking-widest">{order.map((s) => letters[s - 1] ?? '?').join('')}</div>
    </div>
  );
}

function RunesBlock({ p, dd }: { p: MatchDetailPlayer; dd: Ddragon }) {
  const { t } = useTranslation();
  if (!p.perks) return <div className="text-[11px] text-lo-silver/70">{t('md.noRunes')}</div>;
  const sel = p.perks.selections;
  return (
    <div className="flex flex-wrap gap-4" data-testid="md-runes">
      <div><div className="text-[10px] uppercase text-lo-silver/70 mb-1">{dd.treeName(p.perks.primaryStyle)}</div><div className="flex gap-1">{sel.slice(0, 4).map((id, i) => <Img key={i} round src={dd.runeUrl(id)} alt={dd.runeName(id)} size={i === 0 ? 34 : 26} />)}</div></div>
      <div><div className="text-[10px] uppercase text-lo-silver/70 mb-1">{dd.treeName(p.perks.subStyle)}</div><div className="flex gap-1">{sel.slice(4, 6).map((id, i) => <Img key={i} round src={dd.runeUrl(id)} alt={dd.runeName(id)} size={26} />)}</div></div>
      <div><div className="text-[10px] uppercase text-lo-silver/70 mb-1">{t('md.shards')}</div><div className="flex gap-1">{p.perks.shards.map((id, i) => <span key={i} className="px-1.5 py-0.5 rounded bg-white/10 text-[10px]" title={String(id)}>{id}</span>)}</div></div>
    </div>
  );
}

function BuildTab({ match, detail, dd }: { match: PostGameMatchInput; detail: MatchDetail; dd: Ddragon }) {
  const { t } = useTranslation();
  const [pid, setPid] = useState(match.myParticipantId);
  const p = detail.players.find((x) => x.participantId === pid) ?? detail.players[0];
  const groups = useMemo(() => groupPurchases(detail.purchases, pid), [detail, pid]);
  return (
    <div className="space-y-3" data-testid="md-build">
      <div className="flex flex-wrap gap-1">{detail.players.map((x) => (
        <button key={x.participantId} type="button" data-testid="md-build-player" onClick={() => setPid(x.participantId)} className={`p-0.5 rounded border ${x.participantId === pid ? 'border-lo-gold' : 'border-white/10 opacity-70'}`}><Champ dd={dd} p={x} size={28} /></button>
      ))}</div>
      <div className="flex items-center gap-2 text-xs"><Champ dd={dd} p={p} size={32} /><b>{p.summonerName || p.championName}</b><span className="text-lo-silver">{p.kills}/{p.deaths}/{p.assists}</span>
        <div className="flex gap-1 ml-2">{p.spells.map((s, i) => <Img key={i} src={dd.spellUrl(s)} alt={dd.spellName(s)} size={22} />)}</div></div>
      <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.build.items')}</div>
        {groups.length === 0 ? <div className="text-[11px] text-lo-silver/70">{t('md.noPurchases')}</div> : (
          <div className="flex flex-wrap gap-x-3 gap-y-2" data-testid="md-purchases">{groups.map((g) => (
            <div key={g.minute} className="flex flex-col items-start"><div className="text-[10px] text-lo-silver/70">{g.minute} min</div><div className="flex gap-0.5">{g.items.map((it, i) => <ItemImg key={i} dd={dd} id={it.itemId} size={26} sold={it.sold} />)}</div></div>
          ))}</div>
        )}
      </div>
      <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.build.final')}</div><div className="flex gap-1">{p.items.map((id, i) => <ItemImg key={i} dd={dd} id={id} size={30} />)}</div></div>
      <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.build.skills')}</div><SkillGrid order={p.skillOrder} /></div>
      <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.build.runes')}</div><RunesBlock p={p} dd={dd} /></div>
    </div>
  );
}

function HBars({ detail, dd, metric, label, myId }: { detail: MatchDetail; dd: Ddragon; metric: (p: MatchDetailPlayer) => number; label: string; myId: number }) {
  const max = Math.max(1, ...detail.players.map(metric));
  return (
    <div className="space-y-0.5" data-testid="md-hbars"><div className="text-[10px] uppercase text-lo-silver/80">{label}</div>
      {[...detail.players].sort((a, b) => metric(b) - metric(a)).map((p) => (
        <div key={p.participantId} className="flex items-center gap-1.5"><Champ dd={dd} p={p} size={16} /><div className="flex-1 h-2 bg-white/8 rounded overflow-hidden"><div style={{ width: `${(metric(p) / max) * 100}%`, background: p.teamId === 100 ? BLUE : RED, outline: p.participantId === myId ? '1px solid #fbbf24' : undefined }} className="h-full" /></div><span className="w-12 text-right text-[10px]">{k(metric(p))}</span></div>
      ))}
    </div>
  );
}

function ChartsTab({ match, detail, dd }: { match: PostGameMatchInput; detail: MatchDetail; dd: Ddragon }) {
  const { t } = useTranslation();
  const myId = match.myParticipantId;
  const me = detail.players.find((p) => p.participantId === myId)!;
  const opp = laneOpponent(detail, myId);
  const mySeries = detail.series.find((s) => s.participantId === myId);
  const opSeries = opp ? detail.series.find((s) => s.participantId === opp.participantId) : undefined;
  const hasSeries = (mySeries?.gold.length ?? 0) > 1;
  const wardMin = useMemo(() => { const a = new Array(Math.ceil(match.durationSec / 60) + 1).fill(0); for (const w of detail.wards) if (w.participantId === myId && w.kind === 'PLACED') a[Math.min(a.length - 1, Math.floor(w.timestampMs / 60000))]++; return a; }, [detail, myId, match.durationSec]);
  return (
    <div className="space-y-4" data-testid="md-charts">
      {hasSeries ? (
        <>
          <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.chart.teamGold')}</div><LineChart testId="md-chart-team" zeroLine fmt={sign} series={[{ id: 'tg', label: t('md.chart.teamGoldLbl'), color: GREEN, values: teamGoldDiff(detail, me.teamId) }]} /></div>
          <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.chart.gold')}</div><LineChart testId="md-chart-gold" fmt={k} series={[{ id: 'me', label: me.championName, color: BLUE, values: mySeries?.gold ?? [] }, ...(opSeries && opp ? [{ id: 'op', label: opp.championName, color: RED, values: opSeries.gold }] : [])]} /></div>
          {opp && <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.chart.laneDiff')}</div><LineChart zeroLine fmt={sign} series={[{ id: 'gd', label: t('md.chart.goldDiff'), color: GOLD, values: seriesDiff(detail, myId, opp.participantId, 'gold') }, { id: 'xd', label: t('md.chart.xpDiff'), color: '#a78bfa', values: seriesDiff(detail, myId, opp.participantId, 'xp'), dashed: true }]} /></div>}
          <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.chart.cs')}</div><LineChart testId="md-chart-cs" series={[{ id: 'me', label: me.championName, color: BLUE, values: mySeries?.cs ?? [] }, ...(opSeries && opp ? [{ id: 'op', label: opp.championName, color: RED, values: opSeries.cs }] : [])]} /></div>
          <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.chart.xp')}</div><LineChart fmt={k} series={[{ id: 'me', label: me.championName, color: BLUE, values: mySeries?.xp ?? [] }, ...(opSeries && opp ? [{ id: 'op', label: opp.championName, color: RED, values: opSeries.xp }] : [])]} /></div>
          <div><div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.chart.wards')}</div><LineChart series={[{ id: 'w', label: t('md.chart.wardsLbl'), color: GREEN, values: wardMin }]} height={90} /></div>
        </>
      ) : <div className="text-xs text-lo-silver">{t('md.noSeries')}</div>}
      <div className="grid md:grid-cols-2 gap-3">
        <HBars detail={detail} dd={dd} myId={myId} label={t('md.col.damage')} metric={(p) => p.damageToChampions} />
        <HBars detail={detail} dd={dd} myId={myId} label={t('md.gold')} metric={(p) => p.goldEarned} />
        <HBars detail={detail} dd={dd} myId={myId} label="CS" metric={(p) => p.cs} />
        <HBars detail={detail} dd={dd} myId={myId} label={t('md.col.vision')} metric={(p) => p.visionScore} />
        <HBars detail={detail} dd={dd} myId={myId} label={t('md.dmgTaken')} metric={(p) => p.damageTaken} />
        <HBars detail={detail} dd={dd} myId={myId} label="KP %" metric={(p) => Math.round(p.killParticipation * 100)} />
      </div>
    </div>
  );
}

function LaneTab({ match, detail, dd, analysis }: { match: PostGameMatchInput; detail: MatchDetail; dd: Ddragon; analysis: PostGameAnalysis | null }) {
  const { t } = useTranslation();
  const me = detail.players.find((p) => p.participantId === match.myParticipantId)!;
  const op = laneOpponent(detail, me.participantId);
  const feed = useMemo(() => buildFeed(match, analysis, me.participantId), [match, analysis, me.participantId]);
  const duels = myDuels(feed, me.participantId);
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
      <div className="flex items-center justify-center gap-4"><div className="text-center"><Champ dd={dd} p={me} size={44} /><div className="text-[11px] text-lo-gold font-bold">{me.championName}</div></div><div className="text-lo-silver text-xs">{t('md.vs')} · {me.role}</div><div className="text-center"><Champ dd={dd} p={op} size={44} /><div className="text-[11px] text-red-300 font-bold">{op.championName}</div></div></div>
      <div className="space-y-1.5 max-w-xl mx-auto">{rows.map(([l, a, b, f, low]) => <VsBar key={l} label={l} mine={a} other={b} fmt={f} lowerIsBetter={low} />)}</div>
      <div>
        <div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.lane.checkpoints')}</div>
        <table className="text-[11px] w-full max-w-xl" data-testid="md-checkpoints"><thead><tr className="text-lo-silver/70 text-left"><th>{t('md.lane.min')}</th><th>{t('md.gold')}</th><th>CS</th><th>XP</th></tr></thead>
          <tbody>{[5, 10, 15, 20, 25].filter((m) => at(m, 'gold')).map((m) => {
            const g = at(m, 'gold')!; const c = at(m, 'cs')!; const x = at(m, 'xp')!;
            const cell = (d: number, f: (n: number) => string) => <td className={d > 0 ? 'text-emerald-300' : d < 0 ? 'text-red-300' : ''}>{d > 0 ? '+' : ''}{f(d)}</td>;
            return <tr key={m} className="border-t border-white/5"><td>{m}'</td>{cell(g.a - g.b, k)}{cell(c.a - c.b, (n) => String(n))}{cell(x.a - x.b, k)}</tr>;
          })}</tbody></table>
      </div>
      <div data-testid="md-duels">
        <div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('md.duels')}</div>
        {duels.length === 0 ? <div className="text-[11px] text-lo-silver/70">{t('md.noDuels')}</div> : (
          <div className="flex flex-wrap gap-1.5">{duels.map((d, i) => { const o = detail.players.find((p) => p.participantId === d.otherId); return (
            <span key={i} className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] ${d.won ? 'border-emerald-400/40 text-emerald-300' : 'border-red-400/40 text-red-300'}`}>{fmtClock(d.sec)} {o && <Champ dd={dd} p={o} size={16} />} {t(d.won ? 'md.duelWon' : 'md.duelLost')}</span>
          ); })}</div>
        )}
      </div>
    </div>
  );
}

type FeedFilter = 'ALL' | 'MINE' | 'KILLS' | 'OBJ';
function TimelineTab({ match, detail, analysis, dd }: { match: PostGameMatchInput; detail: MatchDetail; analysis: PostGameAnalysis | null; dd: Ddragon }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<FeedFilter>('ALL');
  const feed = useMemo(() => buildFeed(match, analysis, match.myParticipantId), [match, analysis]);
  const shown = feed.filter((f) => filter === 'ALL' || (filter === 'MINE' && f.mine) || (filter === 'KILLS' && (f.kind === 'KILL' || f.kind === 'DEATH' || f.kind === 'ASSIST' || f.kind === 'OTHER_KILL')) || (filter === 'OBJ' && (f.kind === 'TOWER' || f.kind === 'ELITE')));
  const pl = (id?: number) => detail.players.find((p) => p.participantId === id);
  const Row = ({ f }: { key?: Key; f: FeedItem }) => {
    const killer = pl(f.killerId); const victim = pl(f.victimId);
    const color = f.kind === 'DEATH' ? 'border-red-400/50' : f.kind === 'KILL' || f.kind === 'ASSIST' ? 'border-emerald-400/50' : f.kind === 'TOWER' || f.kind === 'ELITE' ? 'border-lo-gold/40' : 'border-white/10';
    return (
      <div data-testid="md-feed-row" className={`flex items-center gap-2 rounded border ${color} bg-black/25 px-2 py-1 text-[11px]`}>
        <span className="w-10 text-lo-silver tabular-nums">{fmtClock(f.sec)}</span>
        {killer && victim ? <>
          <Champ dd={dd} p={killer} size={22} /><span className="text-lo-silver">→</span><Champ dd={dd} p={victim} size={22} />
          {f.assistingIds && f.assistingIds.length > 0 && <span className="flex gap-0.5">{f.assistingIds.map((id) => { const a = pl(id); return a ? <Champ key={id} dd={dd} p={a} size={14} /> : null; })}</span>}
          {f.tag && <span className="px-1 rounded bg-white/10 text-[9px] uppercase">{t(`md.tag.${f.tag}` as TranslationKey)}</span>}
          <span className="text-lo-beige/80 flex-1">{f.kind === 'DEATH' ? t('md.feed.death') : f.kind === 'KILL' ? t('md.feed.kill') : f.kind === 'ASSIST' ? t('md.feed.assist') : ''}{f.analysis ? ` — ${f.analysis}` : ''}</span>
        </> : <span className="flex-1 text-lo-beige">{f.kind === 'TOWER' ? `${t(f.towerLost ? 'md.feed.towerLost' : 'md.feed.towerTaken')} ${f.text}` : `${t(f.mine ? 'md.feed.eliteTaken' : 'md.feed.eliteLost')} ${f.elite ?? ''}`}</span>}
      </div>
    );
  };
  return (
    <div className="space-y-2" data-testid="md-timeline">
      <div className="flex gap-1">{(['ALL', 'MINE', 'KILLS', 'OBJ'] as FeedFilter[]).map((fl) => <button key={fl} type="button" data-testid={`md-feed-${fl}`} onClick={() => setFilter(fl)} className={`px-2 py-0.5 rounded border text-[10px] uppercase ${filter === fl ? 'border-lo-gold text-lo-gold' : 'border-white/15 text-lo-silver'}`}>{t(`md.filter.${fl}` as TranslationKey)}</button>)}</div>
      <div className="space-y-1">{shown.map((f, i) => <Row key={i} f={f} />)}{shown.length === 0 && <div className="text-xs text-lo-silver">—</div>}</div>
    </div>
  );
}

export function MatchDetailView({ match, analysis }: { match: PostGameMatchInput; analysis: PostGameAnalysis | null }) {
  const { t } = useTranslation();
  const dd = useDdragon();
  const [tab, setTab] = useState<SubTab>('summary');
  const detail = match.detail;
  if (!detail) return <div className="text-xs text-lo-silver" data-testid="md-nodetail">{t('md.noDetail')}</div>;
  return (
    <div className="space-y-3" data-testid="match-detail">
      <div className="flex gap-1 border-b border-white/10 overflow-x-auto">{SUBTABS.map((s) => <button key={s} type="button" data-testid={`md-tab-${s}`} onClick={() => setTab(s)} className={`px-3 py-1.5 text-xs font-bold uppercase whitespace-nowrap ${tab === s ? 'text-lo-gold border-b-2 border-lo-gold' : 'text-lo-silver'}`}>{t(`md.tab.${s}` as TranslationKey)}</button>)}</div>
      {tab === 'summary' && <SummaryTab match={match} detail={detail} analysis={analysis} dd={dd} />}
      {tab === 'build' && <BuildTab match={match} detail={detail} dd={dd} />}
      {tab === 'charts' && <ChartsTab match={match} detail={detail} dd={dd} />}
      {tab === 'lane' && <LaneTab match={match} detail={detail} dd={dd} analysis={analysis} />}
      {tab === 'timeline' && <TimelineTab match={match} detail={detail} analysis={analysis} dd={dd} />}
    </div>
  );
}
