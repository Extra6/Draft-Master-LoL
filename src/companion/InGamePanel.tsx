import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from '../i18n';
import type { Champion, Role } from '../types';
import { analyzeInGame, type LiveClientData } from './inGame';
import { loadItemCatalog, type ItemCatalog } from '../builds/itemCatalog';
import { buildAdvice } from '../builds/buildAdvisor';
import BuildAdvisorCard from '../builds/BuildAdvisorCard';
import OverlayOrders from './OverlayOrders';
import { Card } from './ui';

const PROV = { DATA: 'text-emerald-300', READING: 'text-lo-silver' } as const;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function InGamePanel({ data, champions, role }: { data: LiveClientData; champions: Champion[]; /** Rol ya conocido (del draft); si la API en vivo no trae posición se usa este. */ role?: Role | null }) {
  const { t } = useTranslation();
  const [catalog, setCatalog] = useState<ItemCatalog | null>(null);
  useEffect(() => { let on = true; loadItemCatalog().then((c) => { if (on) setCatalog(c); }).catch(() => {}); return () => { on = false; }; }, []);
  const idByName = useMemo(() => new Map(champions.map((c) => [c.name.toLowerCase(), c.id])), [champions]);
  const toId = (n?: string) => (n ? idByName.get(n.toLowerCase()) ?? n.replace(/[^A-Za-z]/g, '') : '');

  const base = useMemo(() => analyzeInGame(data, { role }), [data, role]);
  const nextItem = useMemo(() => {
    if (!base?.me || !catalog || !base.me.role) return null;
    const myTeam = data.allPlayers?.find((p) => p.championName === base.me!.championId)?.team;
    const enemies = (data.allPlayers ?? []).filter((p) => p.team && p.team !== myTeam).map((p) => toId(p.championName)).filter(Boolean);
    const advice = buildAdvice(toId(base.me.championId), base.me.role, enemies, catalog);
    const owned = new Set(base.me.items.map((n) => n.toLowerCase()));
    const pick = advice.picks.find((p) => !owned.has(p.name.toLowerCase()));
    return pick ? { name: pick.name, goldTotal: pick.goldTotal } : null;
  }, [base, catalog, data, idByName]);
  const report = useMemo(() => analyzeInGame(data, { nextItem, role }), [data, nextItem, role]);
  if (!report) return null;
  const me = report.me;
  const meId = me ? toId(me.championId) : '';
  const myTeam = me ? data.allPlayers?.find((p) => p.championName === me.championId)?.team : undefined;
  const enemyIds = (data.allPlayers ?? []).filter((p) => p.team && p.team !== myTeam).map((p) => toId(p.championName)).filter(Boolean);
  const tipLine = (tip: (typeof report.tips)[number]) => (tip.textKey ? t(tip.textKey as never, tip.textParams) : tip.text);
  return (
    <div data-testid="overlay-ingame" className="mx-auto w-full max-w-3xl space-y-4">
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-lo-silver">{t('live.title')}</div>
            <div className="text-[28px] font-bold leading-none tabular-nums text-lo-goldtext">{mmss(Math.floor(report.gameTimeSec))}</div>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-lo-silver">{t('live.teamKills')}</div>
            <div className="text-[22px] font-bold leading-none"><span className="text-sky-300">{report.allyKills}</span><span className="text-lo-silver/60 mx-1.5">–</span><span className="text-rose-300">{report.enemyKills}</span></div>
          </div>
        </div>
        {me && (
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2"><div className="text-[10px] uppercase tracking-wider text-lo-silver">KDA</div><div className="text-[17px] font-bold tabular-nums">{me.kills}/{me.deaths}/{me.assists}</div></div>
            <div data-testid="live-cs" className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2"><div className="text-[10px] uppercase tracking-wider text-lo-silver">{t('live.cs')}</div><div className="text-[17px] font-bold tabular-nums">{me.csPerMin ?? '-'}{me.csTarget ? <span className="text-[11px] font-normal text-lo-silver"> · {t('live.ref', { t: me.csTarget })}</span> : null}</div></div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2"><div className="text-[10px] uppercase tracking-wider text-lo-silver">{t('live.goldLabel')}</div><div className="text-[17px] font-bold tabular-nums text-amber-200">{me.currentGold}</div></div>
          </div>
        )}
      </Card>
      {me?.role && meId && (
        <div data-testid="live-build" className="space-y-3">
          <OverlayOrders champ={meId} role={me.role} />
          <BuildAdvisorCard champion={meId} role={me.role} enemies={enemyIds} compact />
        </div>
      )}
      <div data-testid="live-more" className="space-y-4">
        <Card title={t('live.objectivesTitle')} testid="live-objectives">
          <div className="grid grid-cols-2 gap-2.5">
            {report.objectives.map((o) => (
              <div key={o.kind} className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
                <div className="text-[11px] font-semibold text-lo-goldtext">{t(o.kind === 'DRAGON' ? 'live.dragon' : 'live.baron')}</div>
                <div className="text-[14px] font-bold text-lo-beige">
                  {o.status === 'UP' ? t('live.up') : o.status === 'SPAWNS_IN' ? t('live.spawnsIn', { s: mmss(o.etaSec ?? 0) }) : o.etaSec !== null ? t('live.baronIn', { s: mmss(o.etaSec) }) : t('live.baronApprox')}
                </div>
                {(o.allyTaken > 0 || o.enemyTaken > 0) && <div className="text-[11px] text-lo-silver">{t('live.taken', { a: o.allyTaken, e: o.enemyTaken })}</div>}
              </div>
            ))}
          </div>
        </Card>
        {report.tips.length > 0 && (
          <Card title={t('live.tips')} testid="live-tips">
            <ul className="space-y-2.5">
              {report.tips.map((tip) => (
                <li key={tip.id} className="flex gap-2 text-[12px] leading-snug text-lo-beige/95">
                  <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lo-gold" />
                  <span>{tipLine(tip)} <span className={`text-[9px] uppercase ${PROV[tip.provenance]}`}>[{t(tip.provenance === 'DATA' ? 'coach.prov.DATA' : 'coach.prov.READING')}]</span></span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      <div className="text-[10px] text-lo-silver/60 px-1">{t('live.note')}</div>
    </div>
  );
}
