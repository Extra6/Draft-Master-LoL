import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from '../i18n';
import type { Champion, Role } from '../types';
import { analyzeInGame, type LiveClientData } from './inGame';
import { loadItemCatalog, type ItemCatalog } from '../builds/itemCatalog';
import { buildAdvice } from '../builds/buildAdvisor';
import BuildAdvisorCard from '../builds/BuildAdvisorCard';
import OverlayOrders from './OverlayOrders';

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
  return (
    <div data-testid="overlay-ingame" className="rounded-xl border border-lo-gold/25 bg-black/30 p-3 space-y-2">
      <div className="flex items-center justify-between text-[10px] font-mono uppercase text-lo-gold font-bold">
        <span>{t('live.title')} · {mmss(Math.floor(report.gameTimeSec))}</span>
        <span>{t('live.kills', { a: report.allyKills, e: report.enemyKills })}</span>
      </div>
      {me && (
        <div className="flex flex-wrap gap-3 text-[11px] text-lo-beige">
          <span>{me.kills}/{me.deaths}/{me.assists}</span>
          <span data-testid="live-cs">{t('live.cs')} {me.csPerMin ?? '-'}{me.csTarget ? ` (${t('live.ref', { t: me.csTarget })})` : ''}</span>
          <span>{t('live.gold', { g: me.currentGold })}</span>
        </div>
      )}
      {me?.role && meId && (
        <div data-testid="live-build" className="space-y-1.5">
          <OverlayOrders champ={meId} role={me.role} />
          <BuildAdvisorCard champion={meId} role={me.role} enemies={enemyIds} compact />
        </div>
      )}
      <details data-testid="live-more" className="group">
        <summary className="cursor-pointer text-[10px] uppercase text-lo-silver/80 select-none">{t('live.more')}</summary>
      <div className="space-y-0.5 text-[11px] mt-1" data-testid="live-objectives">
        {report.objectives.map((o) => (
          <div key={o.kind}>
            <span className="text-lo-gold font-bold">{t(o.kind === 'DRAGON' ? 'live.dragon' : 'live.baron')}: </span>
            <span className="text-lo-beige/90">
              {o.status === 'UP' ? t('live.up') : o.status === 'SPAWNS_IN' ? t('live.spawnsIn', { s: mmss(o.etaSec ?? 0) }) : o.etaSec !== null ? t('live.baronIn', { s: mmss(o.etaSec) }) : t('live.baronApprox')}
            </span>
            {(o.allyTaken > 0 || o.enemyTaken > 0) && <span className="text-lo-silver"> · {t('live.taken', { a: o.allyTaken, e: o.enemyTaken })}</span>}
          </div>
        ))}
      </div>
      {report.tips.length > 0 && (
        <div data-testid="live-tips">
          <div className="text-[10px] uppercase text-lo-silver/80">{t('live.tips')}</div>
          {report.tips.map((tip) => <div key={tip.id} className="text-[11px] text-lo-beige/90">• {tip.textKey ? t(tip.textKey as never, tip.textParams) : tip.text} <span className={`text-[9px] uppercase ${PROV[tip.provenance]}`}>[{t(tip.provenance === 'DATA' ? 'coach.prov.DATA' : 'coach.prov.READING')}]</span></div>)}
        </div>
      )}
      </details>
      <div className="text-[9px] text-lo-silver/60">{t('live.note')}</div>
    </div>
  );
}
