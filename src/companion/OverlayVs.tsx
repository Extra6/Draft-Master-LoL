import { memo, useEffect, useMemo, useState } from 'react';
import { useTranslation } from '../i18n';
import type { Champion, Role } from '../types';
import { ladderMatchupView, loadLadderRelations } from '../utils/ladderRelations';
import { SafeImg } from './SafeImg';

/** Muestra mínima de partidas reales para mostrar un winrate de enfrentamiento sin atenuarlo. */
export const VS_MIN_RAW = 20;

export interface VsCell {
  /** Winrate (0–100) del campeón aliado contra ese enemigo en cualquier posición; null si no hay datos. */
  winRate: number | null;
  /** Partidas reales (sin ponderar) del cruce. */
  raw: number;
  /** true si la muestra es menor a VS_MIN_RAW: se muestra atenuado y como orientativo. */
  scarce: boolean;
}

/** Celda de enfrentamiento: usa solo evidencia del ladder; sin datos devuelve winRate null (nunca 50 inventado). */
export function vsCell(championId: string, role: Role, enemyId: string): VsCell {
  const g = ladderMatchupView(championId, role, enemyId).general;
  if (!g || g.raw <= 0) return { winRate: null, raw: 0, scarce: true };
  return { winRate: Math.round(g.winRate * 1000) / 10, raw: g.raw, scarce: g.raw < VS_MIN_RAW };
}

export const vsTone = (c: VsCell): string => {
  if (c.winRate == null) return 'text-lo-silver/50';
  const base = c.winRate >= 52 ? 'text-emerald-300' : c.winRate <= 48 ? 'text-rose-300' : 'text-lo-silver';
  return c.scarce ? `${base} opacity-60` : base;
};

interface Row { id: string; role: Role; isMe: boolean }

function Icon({ champ, size }: { champ?: Champion; size: number }) {
  if (!champ) return <div style={{ width: size, height: size }} className="rounded bg-white/10 border border-white/10" />;
  return <SafeImg src={champ.image} alt={champ.name} width={size} height={size} className="rounded border border-white/20" />;
}

/**
 * Al terminar el draft: winrate de cada campeón aliado contra cada campeón enemigo, específicamente (ladder Diamante 4+).
 * Reemplaza al panel de picks cuando ya no queda nada por elegir.
 */
const OverlayVs = memo(function OverlayVs({ allies, enemyIds, champ }: { allies: Row[]; enemyIds: string[]; champ: (id: string | null | undefined) => Champion | undefined }) {
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  useEffect(() => { let on = true; loadLadderRelations().then(() => on && setReady(true)).catch(() => {}); return () => { on = false; }; }, []);
  const cells = useMemo(() => allies.map((a) => enemyIds.map((e) => vsCell(a.id, a.role, e))), [allies, enemyIds, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const any = cells.some((r) => r.some((c) => c.winRate != null));
  return (
    <div data-testid="overlay-vs" className="rounded border border-white/10 bg-black/30 p-1.5">
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-[11px] font-bold text-lo-gold uppercase">{t('ovl.vs.title')}</span>
        <span className="text-[9px] text-lo-silver/60">{t('ovl.vs.legend')}</span>
      </div>
      <table className="w-full border-separate" style={{ borderSpacing: '2px' }}>
        <thead>
          <tr>
            <th />
            {enemyIds.map((e, i) => <th key={`${e}-${i}`} className="font-normal"><span className="inline-block" title={champ(e)?.name ?? e}><Icon champ={champ(e)} size={24} /></span></th>)}
          </tr>
        </thead>
        <tbody>
          {allies.map((a, ri) => (
            <tr key={`${a.id}-${a.role}`} data-testid={a.isMe ? 'overlay-vs-me' : undefined} className={a.isMe ? 'bg-lo-gold/10' : undefined}>
              <td className="pr-1"><span className="inline-block align-middle" title={champ(a.id)?.name ?? a.id}><Icon champ={champ(a.id)} size={24} /></span></td>
              {cells[ri].map((c, ci) => (
                <td key={ci} className={`text-center tabular-nums text-[11px] ${vsTone(c)}`} title={c.winRate == null ? t('ovl.vs.nodata') : t('ovl.vs.tip', { n: c.raw })}>
                  {c.winRate == null ? '–' : `${Math.round(c.winRate)}%`}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!any && <div className="text-[10px] text-lo-silver/70 mt-1">{ready ? t('ovl.vs.empty') : t('ovl.vs.loading')}</div>}
    </div>
  );
});

export default OverlayVs;
