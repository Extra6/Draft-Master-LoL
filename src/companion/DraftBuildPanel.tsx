import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from '../i18n';
import type { Role } from '../types';
import { loadItemCatalog, loadRuneCatalog, loadSpellCatalog, type ItemCatalog, type RuneCatalog, type SpellCatalog } from '../builds/itemCatalog';
import { describeLadderBuild, getLadderBuild, LADDER_BUILDS } from '../builds/ladderBuilds';
import BuildAdvisorCard from '../builds/BuildAdvisorCard';

/** Build del campeón en champ select: ítems finales Master+, runas, hechizos y situacionales contra los enemigos ya visibles. */
export default function DraftBuildPanel({ championId, championName, role, enemies, mine }: { championId: string; championName: string; role: Role; enemies: string[]; mine: boolean }) {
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
          <div className="text-[9px] text-lo-silver/70">{t('dbuild.note', { n: d.games })}</div>
        </div>
      )}
      {enemies.length > 0 && <BuildAdvisorCard champion={championId} role={role} enemies={enemies} catalog={items ?? undefined} compact />}
    </div>
  );
}
