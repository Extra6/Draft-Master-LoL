import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from '../i18n';
import type { Role } from '../types';
import { loadItemCatalog, loadRuneCatalog, loadSpellCatalog, type ItemCatalog, type RuneCatalog, type SpellCatalog } from '../builds/itemCatalog';
import { describeLadderBuild, getLadderBuild, LADDER_BUILDS } from '../builds/ladderBuilds';
import { ladderItemAdjustments, ladderVs, loadLadderRelations } from '../utils/ladderRelations';
import BuildAdvisorCard from '../builds/BuildAdvisorCard';

/** Build del campeón en champ select: ítems finales Diamante 4+, runas, hechizos y situacionales contra los enemigos ya visibles. */
export default function DraftBuildPanel({ championId, championName, role, enemies, allies = [], mine }: { championId: string; championName: string; role: Role; enemies: string[]; allies?: string[]; mine: boolean }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<ItemCatalog | null>(null);
  const [runes, setRunes] = useState<RuneCatalog | null>(null);
  const [spells, setSpells] = useState<SpellCatalog | null>(null);
  useEffect(() => {
    let on = true;
    loadItemCatalog().then((c) => on && setItems(c)).catch(() => {});
    loadRuneCatalog().then((c) => on && setRunes(c)).catch(() => {});
    loadSpellCatalog().then((c) => on && setSpells(c)).catch(() => {});
    return () => { on = false; };
  }, []);
  const [relReady, setRelReady] = useState(false);
  useEffect(() => { let on = true; loadLadderRelations().then(() => on && setRelReady(true)); return () => { on = false; }; }, []);
  const vsRows = useMemo(() => (relReady ? enemies.map((e) => ({ e, s: ladderVs(championId, role, e) })).filter((x) => x.s && x.s.raw >= 8) : []), [relReady, enemies, championId, role]);
  // Rival de línea: el enemigo visible con más duelos reales en la misma línea (el rol rival nunca se asume en champ select).
  const laneOpp = useMemo(() => {
    if (!relReady) return undefined;
    let best: { e: string; raw: number } | undefined;
    for (const e of enemies) { const s = ladderVs(championId, role, e, role); if (s && s.raw >= 8 && (!best || s.raw > best.raw)) best = { e, raw: s.raw }; }
    return best?.e;
  }, [relReady, enemies, championId, role]);
  const adj = useMemo(() => (relReady && (enemies.length || allies.length) ? ladderItemAdjustments(championId, role, { enemies, allies, laneOpponent: laneOpp }).filter((a) => a.ctx.raw >= 15) : []), [relReady, enemies, allies, laneOpp, championId, role]);
  const itemName = (id: number) => items?.items.find((i) => i.id === String(id))?.name ?? `#${id}`;
  const raw = getLadderBuild(championId, role);
  const d = useMemo(() => (raw ? describeLadderBuild(raw, items, runes, spells) : null), [raw, items, runes, spells]);
  return (
    <div data-testid="draft-build" className="rounded-xl border border-lo-gold/25 bg-black/30 p-3 space-y-2">
      <div className="text-[10px] font-mono uppercase text-lo-gold font-bold">{t(mine ? 'dbuild.titleMine' : 'dbuild.titleTop', { c: championName })}</div>
      {!d ? (
        <div className="text-[11px] text-lo-silver" data-testid="draft-build-nodata">{LADDER_BUILDS.meta.champRoles === 0 ? t('dbuild.noData') : t('dbuild.noChamp')}</div>
      ) : (
        <div className="space-y-1.5 text-[11px]">
          {d.coreItems.length > 0 && (
            <div data-testid="draft-build-items"><span className="text-lo-gold font-bold">{t('dbuild.items')}: </span>
              {d.coreItems.map((i) => <span key={i.id} className="inline-block mr-2">{i.name} <span className="text-lo-silver">({i.pickRate}% · {i.winRate}% WR)</span></span>)}
              {d.boots && <span className="inline-block mr-2">{d.boots.name} <span className="text-lo-silver">({d.boots.pickRate}%)</span></span>}
            </div>
          )}
          {d.page && (
            <div data-testid="draft-build-runes"><span className="text-lo-gold font-bold">{t('dbuild.runes')}: </span>
              {d.page.primaryTree}: {d.page.main.join(' · ')} <span className="text-lo-silver">+</span> {d.page.secondaryTree}: {d.page.sub.join(' · ')} <span className="text-lo-silver">({d.page.pickRate}% · {d.page.winRate}% WR)</span>
            </div>
          )}
          {d.spells[0] && <div><span className="text-lo-gold font-bold">{t('dbuild.spells')}: </span>{d.spells[0].names.join(' + ')} <span className="text-lo-silver">({d.spells[0].pickRate}%)</span></div>}
          {d.more && (
            <details data-testid="draft-build-more" className="rounded border border-white/10 p-1.5">
              <summary className="cursor-pointer text-lo-gold font-bold">{t('dbuild.more')}</summary>
              <div className="mt-1 space-y-1 text-lo-silver">
                {d.more.blueWr !== null && d.more.redWr !== null && <div>{t('dbuild.side', { b: d.more.blueWr, bn: d.more.blueGames, r: d.more.redWr, rn: d.more.redGames })}</div>}
                {d.more.len.length > 0 && <div>{t('dbuild.len')}: {d.more.len.map((l) => `${l.label} min: ${l.winRate}% (${l.games})`).join(' · ')}</div>}
                {d.more.avg && <div>{t('dbuild.avg', { k: d.more.avg.k, d: d.more.avg.d, a: d.more.avg.a, cs: d.more.avg.cspm, dpm: d.more.avg.dpm, gpm: d.more.avg.gpm, vpm: d.more.avg.vpm, dur: Math.round(d.more.avg.dur / 60) })}</div>}
                {d.more.shards && <div>{t('dbuild.shards')}: {d.more.shards.names.join(' · ')} ({d.more.shards.pickRate}% · {d.more.shards.winRate}% WR)</div>}
                {d.more.runes.length > 0 && <div>{t('dbuild.runeStats')}: {d.more.runes.map((r) => `${r.name} ${r.pickRate}% · ${r.winRate}% WR`).join(' | ')}</div>}
                {d.more.pairs.length > 0 && <div>{t('dbuild.pairs')}: {d.more.pairs.map((p) => `${p.names.join(' + ')} (${p.pickRate}% · ${p.winRate}% WR)`).join(' | ')}</div>}
                {d.more.patches.length > 0 && <div>{t('dbuild.patches')}: {d.more.patches.map((p) => `${p.patch}: ${p.winRate}% (${p.games})`).join(' · ')}</div>}
              </div>
            </details>
          )}
          <div className="text-[9px] text-lo-silver/70">{t('dbuild.note', { n: d.games })}{d.more ? ` · ${t('dbuild.raw', { n: d.more.raw })}` : ''}</div>
        </div>
      )}
      {(vsRows.length > 0 || adj.length > 0) && (
        <div data-testid="draft-build-vs" className="space-y-1 text-[11px]">
          {vsRows.map(({ e, s }) => (
            <div key={e}><span className="text-lo-gold font-bold">{t('dbuild.vs', { e })}: </span>{Math.round(s!.winRate * 100)}% WR ({s!.raw}) · {s!.k}/{s!.d}/{s!.a} · {s!.gpm} {t('dbuild.gold')} · {s!.xpm} {t('dbuild.xp')}
              {s!.goldDiff !== null && <span className="text-lo-silver"> · Δ {s!.goldDiff > 0 ? '+' : ''}{s!.goldDiff} {t('dbuild.gold')}, {s!.xpDiff! > 0 ? '+' : ''}{s!.xpDiff} {t('dbuild.xp')}, {s!.csDiff! > 0 ? '+' : ''}{s!.csDiff} CS</span>}</div>
          ))}
          {adj.map((a) => (
            <div key={a.key}><span className="text-lo-gold font-bold">{t(a.label === 'lane' ? 'dbuild.itemsLane' : a.label === 'ally' ? 'dbuild.itemsWith' : 'dbuild.itemsVs', { e: a.key.slice(3) })}: </span>
              {a.up.map((i) => `${itemName(i.id)} +${Math.round(i.lift * 100)}pp`).join(' · ')}{a.down.length > 0 && <span className="text-lo-silver"> | {a.down.map((i) => `${itemName(i.id)} ${Math.round(i.lift * 100)}pp`).join(' · ')}</span>}
              <span className="text-lo-silver"> ({a.ctx.raw})</span></div>
          ))}
        </div>
      )}
      {enemies.length > 0 && <BuildAdvisorCard champion={championId} role={role} enemies={enemies} catalog={items ?? undefined} compact />}
    </div>
  );
}
