/**
 * Primitivas visuales del overlay: un solo lenguaje de diseño para todas las pantallas.
 *  - Portrait: retrato de campeón (con ficha de iniciales si no hay imagen) y ranura vacía.
 *  - Card / SectionTitle: secciones separadas con título, aire y borde sutil.
 *  - Chip: etiquetas cortas con tono semántico.
 *  - Meter: barra 0–100 con tono por valor.
 *  - PickTile: la tarjeta de un campeón recomendado (retrato, nombre, puntaje general y de línea).
 */
import type { Key, ReactNode } from 'react';
import type { Champion } from '../types';
import { SafeImg } from './SafeImg';

export type Tone = 'good' | 'bad' | 'warn' | 'info' | 'brand' | 'neutral';

const CHIP_TONE: Record<Tone, string> = {
  good: 'text-emerald-200 bg-emerald-400/10 border-emerald-300/25',
  bad: 'text-rose-200 bg-rose-400/10 border-rose-300/25',
  warn: 'text-amber-200 bg-amber-400/10 border-amber-300/25',
  info: 'text-sky-200 bg-sky-400/10 border-sky-300/25',
  brand: 'text-lo-goldtext bg-lo-gold/15 border-lo-gold/30',
  neutral: 'text-lo-silver bg-white/5 border-white/10',
};

/** Valor 0–100 (50 = neutro) → tono. */
export const toneOfScore = (v: number | null | undefined): Tone => (v == null ? 'neutral' : v >= 56 ? 'good' : v <= 44 ? 'bad' : 'neutral');
export const textToneOfScore = (v: number | null | undefined) => (v == null ? 'text-lo-silver/60' : v >= 56 ? 'text-emerald-300' : v <= 44 ? 'text-rose-300' : 'text-lo-beige');

/** 3217.42 → "3,2k"; 840.3 → "840" (las muestras ponderadas no se muestran con decimales). */
export function fmtSample(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '–';
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(n));
}

export function Portrait({ champ, size = 48, ring = '', dim = false, className = '' }: { champ?: Champion; size?: number; ring?: string; dim?: boolean; className?: string }) {
  if (!champ) {
    return <span style={{ width: size, height: size }} className={`inline-block shrink-0 rounded-xl border border-dashed border-white/15 bg-white/[0.03] ${ring} ${className}`} />;
  }
  return <SafeImg src={champ.image} alt={champ.name} width={size} height={size} className={`rounded-xl border border-white/15 object-cover ${dim ? 'opacity-55 grayscale-[40%]' : ''} ${ring} ${className}`} />;
}

export function SectionTitle({ children, aside, id }: { children: ReactNode; aside?: ReactNode; id?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <h2 id={id} className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-lo-silver">
        <span aria-hidden className="h-3.5 w-1 rounded-full bg-lo-gold" />
        {children}
      </h2>
      {aside && <div className="text-[11px] text-lo-silver/70 min-w-0">{aside}</div>}
    </div>
  );
}

export const CARD_CLASS = 'rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.055] to-white/[0.02] p-4 shadow-[0_1px_0_rgba(255,255,255,0.04)_inset,0_8px_24px_-12px_rgba(0,0,0,0.6)]';

export function Card({ title, aside, children, testid, className = '' }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; testid?: string; className?: string }) {
  return (
    <section data-testid={testid} className={`${CARD_CLASS} ${className}`}>
      {title && <SectionTitle aside={aside}>{title}</SectionTitle>}
      {children}
    </section>
  );
}

export function Chip({ tone = 'neutral', children, title, testid }: { tone?: Tone; children: ReactNode; title?: string; testid?: string }) {
  return <span data-testid={testid} title={title} className={`inline-flex max-w-full items-center gap-1 overflow-hidden rounded-full border px-2 py-[1px] text-[10px] font-medium leading-4 whitespace-nowrap ${CHIP_TONE[tone]}`}>{children}</span>;
}

const BAR_TONE: Record<Tone, string> = { good: 'bg-emerald-400', bad: 'bg-rose-400', warn: 'bg-amber-400', info: 'bg-sky-400', brand: 'bg-lo-gold', neutral: 'bg-lo-silver/70' };

export function Meter({ value, tone = 'brand', className = '' }: { value: number | null; tone?: Tone; className?: string }) {
  const w = value == null || !Number.isFinite(value) ? 0 : Math.max(3, Math.min(100, value));
  return (
    <span aria-hidden className={`block h-1.5 w-full overflow-hidden rounded-full bg-white/10 ${className}`}>
      <span className={`block h-full rounded-full ${BAR_TONE[tone]} transition-[width] duration-300`} style={{ width: `${w}%` }} />
    </span>
  );
}

export interface PickTileProps {
  key?: Key;
  rank: number;
  champ?: Champion;
  fallbackName: string;
  total: number;
  lane: number | null;
  comp?: number | null;
  best?: boolean;
  selected?: boolean;
  /** Valor máximo de la lista, para escalar la barra del puntaje general. */
  top: number;
  subline?: ReactNode;
  chips?: ReactNode;
  corner?: ReactNode;
  showScores?: boolean;
  onClick?: () => void;
  expanded?: boolean;
  title?: string;
  testids?: { tile?: string; toggle?: string };
  /** Tarjeta de ban: más chica y sin puntaje de línea. */
  ban?: boolean;
}

/** Tarjeta de un campeón recomendado. Lo primero que se lee es el nombre y el puntaje general; debajo, el duelo de línea. */
export function PickTile({ rank, champ, fallbackName, total, lane, comp, best, selected, top, subline, chips, corner, showScores = true, onClick, expanded, title, testids, ban = false }: PickTileProps) {
  const name = champ?.name ?? fallbackName;
  const frame = selected ? 'border-lo-gold/70 bg-lo-gold/[0.10] shadow-[0_0_0_1px_rgba(155,140,255,0.35),0_10px_30px_-12px_rgba(155,140,255,0.45)]' : best ? 'border-lo-gold/40 bg-lo-gold/[0.06]' : 'border-white/10 bg-white/[0.035] hover:border-white/25 hover:bg-white/[0.06]';
  return (
    <li data-testid={testids?.tile} className="min-w-0">
      <button
        type="button"
        data-testid={testids?.toggle}
        aria-expanded={expanded}
        aria-pressed={selected}
        title={title}
        onClick={onClick}
        className={`group relative flex h-full w-full flex-col items-center gap-1.5 rounded-2xl border px-3 pb-3 pt-3 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lo-gold ${frame}`}
      >
        <span className={`absolute left-2.5 top-2.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${best ? 'bg-lo-gold text-[#14131f]' : 'bg-black/45 text-lo-silver'}`}>{rank}</span>
        {corner && <span className="absolute right-2.5 top-2.5">{corner}</span>}
        <Portrait champ={champ} size={ban ? 48 : 56} ring={best ? 'ring-2 ring-lo-gold/70' : ''} />
        <span className="w-full truncate text-[14px] font-semibold leading-tight text-lo-beige">{name}</span>
        {showScores && (
          <span className="flex w-full flex-col gap-1.5">
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-lo-silver/60">{ban ? 'Prioridad' : 'Total'}</span>
              <span data-testid="overlay-score-total" className="text-[28px] font-bold leading-none tabular-nums text-lo-goldtext">{Math.round(total)}</span>
            </span>
            {!ban && (
              <>
                <span className="flex items-center justify-between text-[11px]">
                  <span className="text-[9px] font-semibold uppercase tracking-wider text-lo-silver/60">Línea</span>
                  <span data-testid="overlay-score-lane" className={`font-bold tabular-nums ${textToneOfScore(lane)}`}>{lane ?? '–'}</span>
                </span>
                <Meter value={lane} tone={toneOfScore(lane)} />
              </>
            )}
            {!ban && comp != null && Math.abs(comp - 50) >= 3 && (
              <span className="flex items-center justify-between text-[11px]">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-lo-silver/60">Equipo</span>
                <span data-testid="overlay-score-comp" className={`font-bold tabular-nums ${textToneOfScore(comp)}`}>{comp}</span>
              </span>
            )}
          </span>
        )}
        {subline && <span className="w-full truncate text-[10px] text-lo-silver/70">{subline}</span>}
        {chips && <span className="flex min-h-[18px] flex-wrap items-center justify-center gap-1">{chips}</span>}
      </button>
    </li>
  );
}
