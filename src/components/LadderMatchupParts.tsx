import { useState } from 'react';
import { useTranslation } from '../i18n';
import type { TranslationKey } from '../i18n';
import { itemIconUrl, type ItemCatalog } from '../builds/itemCatalog';
import type { RelationStat, ContextItems } from '../utils/ladderRelations';
import type { TimelineCurve } from '../utils/ladderTimeline';

export const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const sg = (x: number | null, d = 0) => (x === null ? '–' : `${x > 0 ? '+' : ''}${d ? x.toFixed(d) : Math.round(x)}`);
const tone = (x: number | null) => (x === null ? 'text-lo-silver' : x > 0 ? 'text-emerald-400' : x < 0 ? 'text-[#ee5a5a]' : 'text-lo-silver');
const wrTone = (w: number) => (w >= 0.5 ? 'text-emerald-400' : 'text-[#ee5a5a]');

/** Intervalo de confianza de Wilson 95% (sobre partidas reales) de un win rate. */
export function wilson(wr: number, n: number): [number, number] {
  if (n <= 0) return [0, 1];
  const z = 1.96, d = 1 + (z * z) / n, c = wr + (z * z) / (2 * n), m = z * Math.sqrt((wr * (1 - wr)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)];
}

/** Barra de win rate centrada en 50%: verde a la derecha, roja a la izquierda; la franja clara es el IC95%. */
export function WrBar({ wr, n, big }: { wr: number; n: number; big?: boolean }) {
  const [lo, hi] = wilson(wr, n);
  const pos = (x: number) => `${Math.max(0, Math.min(100, x * 100))}%`;
  return (
    <div className={`relative ${big ? 'h-3' : 'h-2'} w-full min-w-[70px] rounded bg-white/10`} aria-hidden>
      <div className="absolute inset-y-0 bg-white/15" style={{ left: pos(lo), width: `${Math.max(0, (hi - lo) * 100)}%` }} />
      <div className={`absolute inset-y-0 ${wr >= 0.5 ? 'bg-emerald-500' : 'bg-[#ee5a5a]'}`} style={wr >= 0.5 ? { left: '50%', width: `${(wr - 0.5) * 100}%` } : { left: pos(wr), width: `${(0.5 - wr) * 100}%` }} />
      <div className="absolute inset-y-[-2px] w-px bg-white/60" style={{ left: '50%' }} />
    </div>
  );
}

/** Tarjeta resumen: win rate grande, barra con IC95%, partidas y veredicto honesto según la muestra. */
export function WrSummary({ title, wr, raw, n }: { title: string; wr: number; raw: number; n?: number }) {
  const { t } = useTranslation();
  const [lo, hi] = wilson(wr, raw);
  const verdict = raw < 30 ? 'lm.v.small' : lo > 0.5 ? 'lm.v.fav' : hi < 0.5 ? 'lm.v.unfav' : 'lm.v.even';
  void n;
  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-3" data-testid="lm-summary">
      <div className="text-[10px] font-mono uppercase text-lo-silver/80">{title}</div>
      <div className="flex items-end gap-3 mt-1">
        <div className={`text-3xl font-bold tabular-nums ${wrTone(wr)}`}>{pct(wr)}</div>
        <div className="pb-1 text-[11px] text-lo-silver">{raw} {t('lm.games')} · IC95% {Math.round(lo * 100)}–{Math.round(hi * 100)}%</div>
        <div className="ml-auto pb-1 text-[11px] font-bold text-lo-beige">{t(verdict as TranslationKey)}</div>
      </div>
      <div className="mt-2"><WrBar wr={wr} n={raw} big /></div>
    </div>
  );
}

/** Tabla de duelos: una fila por rival, con barra de win rate y métricas alineadas. */
export function MatchupTable({ rows, onPick }: { rows: { key: string; label: string; s: RelationStat }[]; onPick?: (champ: string) => void }) {
  const { t } = useTranslation();
  const th = 'px-2 py-1 text-left font-mono uppercase text-[9px] text-lo-silver/80 whitespace-nowrap';
  return (
    <div className="overflow-x-auto rounded-lg border border-white/10">
      <table className="w-full text-[11px] tabular-nums">
        <thead className="bg-black/40"><tr>
          <th className={th}>{t('lm.col.matchup')}</th><th className={th}>{t('lm.col.wr')}</th><th className={th}>{t('lm.col.games')}</th><th className={th}>KDA</th>
          <th className={th}>{t("dbuild.gold")}</th><th className={th}>{t("dbuild.xp")}</th><th className={th}>CS/min</th>
          <th className={th}>Δ {t('dbuild.gold')}</th><th className={th}>Δ {t('dbuild.xp')}</th><th className={th}>Δ CS</th>
        </tr></thead>
        <tbody>
          {rows.map(({ key, label, s }) => (
            <tr key={key} data-testid="lm-row" onClick={onPick ? () => onPick(s.champ) : undefined} className={`border-t border-white/5 ${onPick ? 'cursor-pointer hover:bg-white/5' : ''} ${s.raw < 30 ? 'opacity-70' : ''}`}>
              <td className="px-2 py-1 font-bold text-lo-beige whitespace-nowrap">{label}{s.raw < 30 && <span className="ml-1 text-amber-300/90 text-[10px] font-normal" data-testid="lm-low" title={t('lm.low')}>⚠ {t('lm.lowShort')}</span>}</td>
              <td className="px-2 py-1 min-w-[110px]"><div className="flex items-center gap-2"><span className={`w-11 font-bold ${wrTone(s.winRate)}`}>{pct(s.winRate)}</span><WrBar wr={s.winRate} n={s.raw} /></div></td>
              <td className="px-2 py-1 text-lo-silver">{s.raw}</td>
              <td className="px-2 py-1 text-lo-silver whitespace-nowrap">{s.k}/{s.d}/{s.a}</td>
              <td className="px-2 py-1 text-lo-silver">{Math.round(s.gpm)}</td><td className="px-2 py-1 text-lo-silver">{Math.round(s.xpm)}</td><td className="px-2 py-1 text-lo-silver">{s.cspm}</td>
              <td className={`px-2 py-1 font-bold ${tone(s.goldDiff)}`}>{sg(s.goldDiff)}</td><td className={`px-2 py-1 font-bold ${tone(s.xpDiff)}`}>{sg(s.xpDiff)}</td><td className={`px-2 py-1 font-bold ${tone(s.csDiff)}`}>{sg(s.csDiff, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Metric = 'gold' | 'xp' | 'cs';
/** Ventaja media en la línea por minuto de partida (barras por marca): este duelo vs. el promedio del campeón contra cualquier rival. */
export function TimelineChart({ matchup, general, enemyName }: { matchup: TimelineCurve | null; general: TimelineCurve | null; enemyName: string }) {
  const { t } = useTranslation();
  const [metric, setMetric] = useState<Metric>('gold');
  const main = matchup ?? general;
  if (!main) return <div className="text-lo-silver text-[11px]" data-testid="lm-timeline-empty">{t('lm.tl.empty')}</div>;
  const W = 520, H = 190, padL = 44, padB = 24, padT = 12, innerH = H - padB - padT;
  const series = [{ c: main, label: matchup ? `vs ${enemyName}` : t('lm.tl.general'), color: '#e6c46a' }, ...(matchup && general ? [{ c: general, label: t('lm.tl.general'), color: '#8aa0b8' }] : [])];
  const vals = series.flatMap((s) => s.c.points.map((p) => p[metric]));
  const max = Math.max(10, ...vals.map(Math.abs)); const y = (v: number) => padT + innerH / 2 - (v / max) * (innerH / 2);
  const marks = main.points.map((p) => p.minute);
  const gw = (W - padL - 8) / marks.length, bw = Math.min(26, (gw - 10) / series.length);
  const fmt = (v: number) => (metric === 'cs' ? v.toFixed(1) : String(Math.round(v)));
  return (
    <div data-testid="lm-timeline">
      <div className="flex gap-1 mb-1">{(['gold', 'xp', 'cs'] as const).map((m) => <button key={m} data-testid={`lm-tl-${m}`} onClick={() => setMetric(m)} className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${metric === m ? 'bg-lo-gold/20 border-lo-gold text-lo-gold' : 'border-white/15 text-lo-silver'}`}>{m === 'gold' ? t('lm.tl.gold') : m === 'xp' ? t('lm.tl.xp') : 'CS'}</button>)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[560px]" role="img" aria-label={t('lm.tl.title')}>
        <line x1={padL} x2={W - 8} y1={y(0)} y2={y(0)} stroke="#ffffff55" />
        {[-max, max].map((v) => <g key={v}><line x1={padL} x2={W - 8} y1={y(v)} y2={y(v)} stroke="#ffffff14" strokeDasharray="3 3" /><text x={padL - 4} y={y(v) + 3} textAnchor="end" fontSize="9" fill="#9aa3ad">{v > 0 ? '+' : ''}{fmt(v)}</text></g>)}
        {marks.map((m, i) => (
          <g key={m}>
            {series.map((s, k) => { const v = s.c.points[i][metric]; const x = padL + i * gw + (gw - bw * series.length) / 2 + k * bw; return <g key={k}><rect x={x} y={Math.min(y(0), y(v))} width={bw - 2} height={Math.max(1, Math.abs(y(v) - y(0)))} fill={s.color} opacity={0.9} rx={2} /><text x={x + (bw - 2) / 2} y={v >= 0 ? y(v) - 3 : y(v) + 10} textAnchor="middle" fontSize="9" fill="#e8e0cf">{v > 0 ? '+' : ''}{fmt(v)}</text></g>; })}
            <text x={padL + i * gw + gw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#9aa3ad">{m} min</text>
          </g>
        ))}
      </svg>
      <div className="flex flex-wrap gap-3 text-[10px] text-lo-silver mt-1">{series.map((s) => <span key={s.label} className="flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} />{s.label} ({s.c.games} {t('lm.games')})</span>)}</div>
      {main.aheadWinRate !== null && <div className="mt-2 text-[11px] text-lo-beige" data-testid="lm-tl-ahead">{t('lm.tl.ahead', { w: pct(main.aheadWinRate), n: String(main.aheadGames) })}{main.behindWinRate !== null && <span className="text-lo-silver"> · {t('lm.tl.behind', { w: pct(main.behindWinRate) })}</span>}</div>}
    </div>
  );
}

/** Recomendación de build para el duelo: ítems que suben/bajan frente a la build habitual del campeón + los más usados en el duelo. */
export function MatchupBuild({ ctx, ctxTeam, catalog }: { ctx: ContextItems | null; ctxTeam: ContextItems | null; catalog: ItemCatalog | null }) {
  const { t } = useTranslation();
  const name = (id: number) => catalog?.items.find((i) => i.id === String(id))?.name ?? `#${id}`;
  const icon = (id: number) => (catalog ? <img src={itemIconUrl(catalog.version, String(id))} alt="" width={26} height={26} className="rounded" draggable={false} /> : <span className="inline-block w-[26px] h-[26px] rounded bg-white/10" />);
  const block = (c: ContextItems, title: string, tid: string) => {
    const up = c.items.filter((i) => i.lift >= 0.08).sort((a, b) => b.lift - a.lift).slice(0, 5);
    const down = c.items.filter((i) => i.lift <= -0.08).sort((a, b) => a.lift - b.lift).slice(0, 4);
    const top = [...c.items].sort((a, b) => b.pickRate - a.pickRate).slice(0, 6);
    const chip = (i: (typeof c.items)[number], good?: boolean) => (
      <div key={i.id} className="flex items-center gap-1.5 rounded-lg bg-white/5 px-1.5 py-1" title={`${name(i.id)} · ${Math.round(i.pickRate * 100)}% · WR ${pct(i.winRate)}`}>
        {icon(i.id)}<div className="leading-tight"><div className="text-[11px] text-lo-beige">{name(i.id)}</div><div className={`text-[10px] ${good === undefined ? 'text-lo-silver' : good ? 'text-emerald-400' : 'text-[#ee5a5a]'}`}>{good === undefined ? `${Math.round(i.pickRate * 100)}% · WR ${Math.round(i.winRate * 100)}%` : `${good ? '▲ +' : '▼ '}${Math.round(i.lift * 100)}pp · ${Math.round(i.pickRate * 100)}%`}</div></div>
      </div>
    );
    return (
      <div className="rounded-xl border border-white/10 bg-black/25 p-3" data-testid={tid}>
        <div className="text-[10px] font-mono uppercase text-lo-gold font-bold">{title} <span className="text-lo-silver normal-case font-normal">· {c.raw} {t('lm.games')} · WR {pct(c.winRate)}</span>{c.raw < 30 && <span className="ml-1 text-amber-300/90 text-[10px] normal-case font-normal">⚠ {t('lm.lowShort')}</span>}</div>
        {up.length > 0 && <div className="mt-2"><div className="text-[10px] text-emerald-400 font-bold mb-1">{t('lm.b.up')}</div><div className="flex flex-wrap gap-1.5">{up.map((i) => chip(i, true))}</div></div>}
        {down.length > 0 && <div className="mt-2"><div className="text-[10px] text-[#ee5a5a] font-bold mb-1">{t('lm.b.down')}</div><div className="flex flex-wrap gap-1.5">{down.map((i) => chip(i, false))}</div></div>}
        <div className="mt-2"><div className="text-[10px] text-lo-silver font-bold mb-1">{t('lm.b.common')}</div><div className="flex flex-wrap gap-1.5">{top.map((i) => chip(i))}</div></div>
      </div>
    );
  };
  if (!ctx && !ctxTeam) return <div className="text-lo-silver text-[11px]" data-testid="lm-build-empty">{t('lm.b.empty')}</div>;
  return <div className="grid gap-2 md:grid-cols-2" data-testid="lm-build">{ctx && block(ctx, t('lm.b.lane'), 'lm-build-lane')}{ctxTeam && block(ctxTeam, t('lm.b.team'), 'lm-build-team')}</div>;
}
