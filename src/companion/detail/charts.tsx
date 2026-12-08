import { useState } from 'react';

export interface LineSeries { id: string; label: string; color: string; values: number[]; dashed?: boolean }

/** Gráfico de líneas por minuto en SVG (sin dependencias). Con `zeroLine` marca el 0 (para diferencias). */
export interface ChartMarker { minute: number; color: string; label: string }
export function LineChart({ series, height = 150, zeroLine = false, fmt = (n: number) => String(Math.round(n)), testId, markers = [] }: { series: LineSeries[]; height?: number; zeroLine?: boolean; fmt?: (n: number) => string; testId?: string; markers?: ChartMarker[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = Math.max(0, ...series.map((s) => s.values.length));
  if (n < 2) return <div className="text-[11px] text-lo-silver/70">—</div>;
  const all = series.flatMap((s) => s.values.filter((v) => Number.isFinite(v)));
  let lo = Math.min(...all, zeroLine ? 0 : Infinity); let hi = Math.max(...all, zeroLine ? 0 : -Infinity);
  if (hi === lo) { hi += 1; lo -= 1; }
  const W = 560; const H = height; const pad = { l: 42, r: 8, t: 8, b: 18 };
  const x = (i: number) => pad.l + (i / (n - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const ticks = [lo, (lo + hi) / 2, hi];
  const step = n > 30 ? 5 : n > 15 ? 3 : 2;
  return (
    <div data-testid={testId}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left) / r.width * W - pad.l) / (W - pad.l - pad.r) * (n - 1)); setHover(Math.max(0, Math.min(n - 1, i))); }}>
        {ticks.map((tv, i) => <g key={i}><line x1={pad.l} x2={W - pad.r} y1={y(tv)} y2={y(tv)} stroke="rgba(255,255,255,0.08)" /><text x={pad.l - 4} y={y(tv) + 3} textAnchor="end" fontSize="9" fill="rgba(255,255,255,0.5)">{fmt(tv)}</text></g>)}
        {zeroLine && <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,0.35)" strokeDasharray="3 3" />}
        {Array.from({ length: n }, (_, i) => i).filter((i) => i % step === 0).map((i) => <text key={i} x={x(i)} y={H - 4} textAnchor="middle" fontSize="9" fill="rgba(255,255,255,0.5)">{i}'</text>)}
        {markers.filter((m) => m.minute >= 0 && m.minute <= n - 1).map((m, i) => <g key={i}><line x1={x(m.minute)} x2={x(m.minute)} y1={pad.t} y2={H - pad.b} stroke={m.color} strokeOpacity="0.55" strokeDasharray="2 3" /><circle cx={x(m.minute)} cy={H - pad.b} r="3" fill={m.color}><title>{m.label}</title></circle></g>)}
        {series.map((s) => <polyline key={s.id} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dashed ? '4 3' : undefined} points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />)}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="rgba(255,255,255,0.3)" />}
      </svg>
      <div className="flex flex-wrap gap-3 text-[10px] text-lo-silver">
        {series.map((s) => <span key={s.id} className="flex items-center gap-1"><span className="inline-block w-3 h-0.5" style={{ background: s.color }} />{s.label}{hover !== null && s.values[hover] !== undefined ? `: ${fmt(s.values[hover])}` : ''}</span>)}
        {hover !== null && <span className="text-lo-silver/70">{hover}'</span>}
      </div>
    </div>
  );
}

/** Barra comparativa a dos lados (yo vs rival). */
export function VsBar({ label, mine, other, fmt = (n: number) => String(Math.round(n * 10) / 10), lowerIsBetter = false }: { key?: string | number; label: string; mine: number; other: number; fmt?: (n: number) => string; lowerIsBetter?: boolean }) {
  const total = Math.max(1e-9, Math.abs(mine) + Math.abs(other));
  const mPct = (Math.abs(mine) / total) * 100;
  const better = lowerIsBetter ? mine < other : mine > other;
  return (
    <div className="space-y-0.5" data-testid="md-vsbar">
      <div className="flex justify-between text-[11px]"><span className={better ? 'text-emerald-300 font-bold' : 'text-lo-beige'}>{fmt(mine)}</span><span className="text-lo-silver uppercase text-[10px]">{label}</span><span className={!better && mine !== other ? 'text-red-300 font-bold' : 'text-lo-beige'}>{fmt(other)}</span></div>
      <div className="flex h-1.5 rounded overflow-hidden bg-white/10"><div style={{ width: `${mPct}%` }} className={better ? 'bg-emerald-400' : 'bg-sky-400/70'} /><div style={{ width: `${100 - mPct}%` }} className="bg-red-400/70" /></div>
    </div>
  );
}

/** Barra apilada de daño físico/mágico/verdadero. */
export function DamageBar({ physical, magic, trueD, max }: { physical: number; magic: number; trueD: number; max: number }) {
  const w = (v: number) => `${(v / Math.max(1, max)) * 100}%`;
  return <div className="flex h-1.5 rounded overflow-hidden bg-white/10 w-full"><div style={{ width: w(physical) }} className="bg-orange-400" /><div style={{ width: w(magic) }} className="bg-sky-400" /><div style={{ width: w(trueD) }} className="bg-white" /></div>;
}
