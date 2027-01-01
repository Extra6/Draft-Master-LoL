import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '../i18n';
import type { Role } from '../types';
import { itemIconUrl, loadItemCatalog, loadRuneCatalog, runeIconUrl, type ItemCatalog, type RuneCatalog } from '../builds/itemCatalog';
import { resolveBuildSource } from '../builds/ladderBuilds';
import { getDesktopBridge } from './bridge';
import { buildItemSetPayload, buildRunePagePayload } from './buildImport';
import { ladderItemAdjustments, ladderVs, loadLadderRelations } from '../utils/ladderRelations';
import { recommendBuilds, recommendRunes, situationNeeds, teamProfile, type ItemWhy, type WhyCode } from '../builds/draftBuildReasoner';
import type { TranslationKey } from '../i18n';
import { SafeImg } from './SafeImg';

import type { ResolvedBuildSource } from '../builds/ladderBuilds';

export interface ProvenanceDescriptor {
  kind: 'ladder' | 'lowSample' | 'fallback' | 'noData';
  key: TranslationKey;
  params: Record<string, string | number>;
}

/** Procedencia explícita de la build mostrada (derivada de BuildDataState). */
export function getBuildProvenance(source: Pick<ResolvedBuildSource, 'state' | 'isFallbackToPrimary' | 'sourceRole' | 'games'>): ProvenanceDescriptor {
  if (source.state === 'SIN_BUILD_FIABLE') return { kind: 'noData', key: 'ovl.prov.noData', params: { n: source.games } };
  if (source.isFallbackToPrimary || source.state === 'FALLBACK') return { kind: 'fallback', key: 'ovl.prov.fallback', params: { role: source.sourceRole, n: source.games } };
  if (source.state === 'MUESTRA_BAJA') return { kind: 'lowSample', key: 'ovl.prov.lowSample', params: { n: source.games } };
  return { kind: 'ladder', key: 'ovl.prov.ladder', params: { n: source.games } };
}

/** Procedencia explícita de las runas mostradas (derivada de BuildDataState y lowSampleRunes). */
export function getRuneProvenance(
  source: Pick<ResolvedBuildSource, 'state' | 'isFallbackToPrimary' | 'sourceRole' | 'games'>,
  topRune: { lowSample?: boolean; games: number } | undefined,
): ProvenanceDescriptor {
  if (source.state === 'SIN_BUILD_FIABLE') return { kind: 'noData', key: 'ovl.prov.noData', params: { n: source.games } };
  if (source.isFallbackToPrimary || source.state === 'FALLBACK') return { kind: 'fallback', key: 'ovl.prov.fallback', params: { role: source.sourceRole, n: source.games } };
  if (!topRune) return { kind: 'noData', key: 'ovl.prov.noData', params: { n: source.games } };
  if (topRune.lowSample) return { kind: 'lowSample', key: 'ovl.prov.lowSample', params: { n: topRune.games } };
  return { kind: 'ladder', key: 'ovl.prov.ladder', params: { n: source.games } };
}

/** Runas e ítems de tu campeón una vez cerrado el draft: varias opciones razonadas según tu equipo y el rival. */
export default function OverlayBuild({
  championId,
  championName,
  role,
  allies,
  enemies,
  autoImport = false,
  itemsCatalog,
  runesCatalog,
}: {
  championId: string;
  championName: string;
  role: Role;
  allies: string[];
  enemies: string[];
  autoImport?: boolean;
  itemsCatalog?: ItemCatalog;
  runesCatalog?: RuneCatalog;
}) {
  const { t } = useTranslation();
  const [items, setItems] = useState<ItemCatalog | null>(itemsCatalog ?? null);
  const [runes, setRunes] = useState<RuneCatalog | null>(runesCatalog ?? null);
  const [rel, setRel] = useState(false);
  // Modo demo del navegador (?importdemo=1): simula la importación para poder probar los botones sin la app de escritorio.
  const bridge = getDesktopBridge() ?? (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('importdemo') === '1'
    ? { importBuild: async (k: string, p: unknown) => { ((window as unknown as { __imports?: unknown[] }).__imports ??= []).push([k, p]); return { ok: true as const, detail: 'created' as const }; } } : null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);
  const importError = (code: string) => code === 'NO_CLIENT' ? t('ovl.import.err.NO_CLIENT') : code === 'NO_SLOT' ? t('ovl.import.err.NO_SLOT') : code === 'INVALID' ? t('ovl.import.err.INVALID') : t('ovl.import.err.FAILED');
  const doImport = async (kind: 'runes' | 'items', payload: unknown, assumed = false) => {
    if (!bridge?.importBuild || !payload) return;
    if (mountedRef.current) setMsg(null);
    try {
      const r = await bridge.importBuild(kind as 'runes' | 'items', payload);
      if (!mountedRef.current) return;
      setMsg(r.ok ? { ok: true, text: t(kind === 'items' ? 'ovl.import.itemsOk' : assumed ? 'ovl.import.runesOkAssumed' : 'ovl.import.runesOk') }
        : { ok: false, text: importError((r as { code: string }).code) });
    } catch { if (mountedRef.current) setMsg({ ok: false, text: t('ovl.import.err.FAILED') }); }
  };
  useEffect(() => {
    let on = true;
    if (!itemsCatalog) loadItemCatalog().then((c) => on && setItems(c)).catch(() => {});
    if (!runesCatalog) loadRuneCatalog().then((c) => on && setRunes(c)).catch(() => {});
    loadLadderRelations().then(() => on && setRel(true)).catch(() => {});
    return () => { on = false; };
  }, [itemsCatalog, runesCatalog]);
  const source = useMemo(() => resolveBuildSource(championId, role, undefined, undefined, items), [championId, role, items]);
  const b = source.build;
  const effRole = source.sourceRole;
  const res = useMemo(() => {
    if (!b) return null;
    const ap = teamProfile(allies); const en = teamProfile(enemies);
    const needs = situationNeeds(championId, ap, en);
    const mix = (p: typeof en): 'AP' | 'AD' | 'MIX' => (p.ap >= 0.65 ? 'AP' : p.ad >= 0.65 ? 'AD' : 'MIX');
    let laneOpp: string | undefined; let best = 0;
    if (rel) for (const e of enemies) { const s = ladderVs(championId, effRole, e, role); if (s && s.raw >= 8 && s.raw > best) { best = s.raw; laneOpp = e; } }
    const adj = rel ? ladderItemAdjustments(championId, effRole, { enemies, allies, laneOpponent: laneOpp, enemyMix: en.size >= 3 ? mix(en) : undefined, allyMix: ap.size >= 3 ? mix(ap) : undefined }).filter((a) => a.ctx.raw >= 15) : [];
    return {
      // Activamos lowSampleRunes solo aquí donde la UI garantiza mostrar el aviso "MUESTRA BAJA n=…" en cada tarjeta.
      runes: recommendRunes(b, runes, needs, 4, { lowSampleRunes: true }),
      builds: recommendBuilds(b, items, championId, enemies, {
        adjustments: adj.map((a) => ({ key: a.key, label: a.label, up: a.up, down: a.down, raw: a.ctx.raw })),
        isFallbackToPrimary: source.isFallbackToPrimary,
        lowSample: source.lowSample,
      }),
    };
  }, [b, runes, items, rel, championId, effRole, role, allies, enemies, source.isFallbackToPrimary, source.lowSample]);

  // Importación automática (opcional, desde Ajustes): al cerrar el draft se envía la primera opción de runas y la primera build al cliente. Reemplaza solo lo propio, así que repetirla es inocua.
  const autoDone = useRef('');
  useEffect(() => {
    if (!autoImport || !bridge?.importBuild || !res) return;
    const opt = res.runes[0]; const build = res.builds[0];
    if (!opt?.pageIds || !build) return;
    const key = `${championId}|${role}|${JSON.stringify(opt.pageIds)}|${[build.boots?.id, ...build.items.map((i) => i.id)].join(',')}`;
    if (autoDone.current === key) return;
    autoDone.current = key;
    const r = buildRunePagePayload(opt.pageIds, opt.shards, championName);
    void doImport('runes', r.payload, r.shardsAssumed).then(() => doImport('items', buildItemSetPayload({ championId, role, title: `${championName} ${role}`, boots: build.boots?.id ?? null, core: build.items.map((i) => i.id) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoImport, res, runes, items, championId, role, championName]);

  const why = (w: WhyCode) => t(`ovl.why.${w.code}` as TranslationKey, w.params as Record<string, string | number> | undefined);
  const iWhy = (w: ItemWhy) => w.code === 'need' ? t('ovl.itemWhy.need', { need: t(`ovl.need.${w.params?.need}` as TranslationKey) })
    : w.code === 'ctxLift' ? t('ovl.itemWhy.ctxLift', { pp: w.params?.pp as number, ctx: ctxLabel(String(w.params?.ctx ?? '')) })
    : w.code === 'altCore' ? t('ovl.itemWhy.altCore', { wr: w.params?.wr as number }) : '';
  const ctxLabel = (k: string) => { const [kind, v] = k.split(':'); return kind === 'ed' ? t('ovl.ctx.ed', { v }) : kind === 'ad' ? t('ovl.ctx.ad', { v }) : kind === 'el' ? t('ovl.ctx.el', { v }) : kind === 'ec' ? t('ovl.ctx.ec', { v }) : t('ovl.ctx.ac', { v }); };

  const stateClass =
    source.state === 'DATOS' ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
      : source.state === 'SIN_BUILD_FIABLE' ? 'border-rose-400/40 bg-rose-500/10 text-rose-200'
        : 'border-amber-400/40 bg-amber-500/10 text-amber-200';
  const stateLabel =
    source.state === 'DATOS' ? t('ovl.state.DATOS', { n: source.games })
      : source.state === 'MUESTRA_BAJA' ? t('ovl.state.MUESTRA_BAJA', { n: source.games })
        : source.state === 'FALLBACK' ? t('ovl.state.FALLBACK', { primary: source.sourceRole, n: source.games })
          : t('ovl.state.SIN_BUILD_FIABLE');

  return (
    <div data-testid="overlay-build" className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-lo-gold">{championName}</span>
        <span data-testid={`overlay-build-state-${source.state}`} className={`text-[9px] font-mono uppercase rounded border px-1.5 py-0.5 ${stateClass}`}>
          {stateLabel}
        </span>
      </div>
      {source.isFallbackToPrimary && (
        <div data-testid="overlay-build-fallback" className="text-[10px] leading-tight rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 px-1.5 py-px">
          {t('ovl.build.fallback', { role, primary: source.sourceRole, n: source.games })}
        </div>
      )}
      {source.state === 'MUESTRA_BAJA' && (
        <div data-testid="overlay-build-lowsample" className="text-[10px] leading-tight rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 px-1.5 py-px">
          {t('ovl.build.lowSample', { n: source.games })}
        </div>
      )}
      {source.patchStatus.hasRecentChange && (
        <div data-testid="overlay-build-patchchange" className="text-[10px] leading-tight rounded border border-sky-400/40 bg-sky-500/10 text-sky-200 px-1.5 py-px">
          {source.patchStatus.hasBigChange
            ? t('ovl.build.patchBig', { patches: source.patchStatus.bigPatches.join(', ') })
            : t('ovl.build.patchChange', { patches: source.patchStatus.changedPatches.join(', ') })}
          {source.patchStatus.hasOlderPatchData ? ` · ${t('ovl.build.patchOlderData')}` : ''}
        </div>
      )}
      {!b || !res ? (
        <div className="text-lo-silver text-[10px]" data-testid="overlay-build-nodata">
          {source.state === 'SIN_BUILD_FIABLE'
            ? t((source.incompatibleReason === 'primary_lethality_for_support' ? 'ovl.build.unreliable.primary_lethality_for_support' : 'ovl.build.unreliable.no_ladder_data') as TranslationKey)
            : t('ovl.noData')}
        </div>
      ) : (
        <>
          <section data-testid="overlay-runes" className="space-y-1.5">
            {(() => {
              const rp = getRuneProvenance(source, res.runes[0]);
              return (
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-[10px] uppercase text-lo-silver/80">{t('ovl.runes')}</h3>
                  <span data-testid="overlay-runes-provenance" className={`text-[9px] font-mono ${rp.kind === 'ladder' ? 'text-emerald-300/90' : rp.kind === 'noData' ? 'text-rose-300/90' : 'text-amber-300/90'}`}>{t(rp.key, rp.params)}</span>
                </div>
              );
            })()}
            {res.runes.length === 0 && <div className="text-lo-silver">{runes ? t('ovl.build.noRunesFallback', { n: source.games }) : t('overlay.rec.loading')}</div>}
            {(() => { const els = res.runes.map((o, i) => {
              const info = runes?.runes.get(o.keystoneId);
              return (
                <div key={o.keystoneId} data-testid="overlay-rune-option" className={`rounded border p-1.5 flex gap-2 ${i === 0 ? 'border-lo-gold/50 bg-lo-gold/5' : 'border-white/10 bg-white/5'}`}>
                  {info?.icon ? <SafeImg src={runeIconUrl(info.icon)} alt="" width={32} height={32} className="shrink-0" /> : <div className="w-8 h-8 shrink-0" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2"><span className="font-bold truncate">{o.keystone}</span><span className="text-lo-silver text-[10px] shrink-0">{o.winRate}% · {o.pickRate}%</span></div>
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      <span className="text-[10px] text-sky-300">{t(`ovl.focus.${o.focus}` as TranslationKey)}</span>
                      {o.lowSample && <span data-testid="overlay-rune-lowsample" className="text-[9px] font-mono rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 px-1">{t('ovl.runes.lowSample', { n: o.games })}</span>}
                      {o.partial && <span data-testid="overlay-rune-partial" className="text-[9px] rounded border border-white/20 bg-white/5 text-lo-silver px-1">{t('ovl.runes.partial')}</span>}
                    </div>
                    {(o.main.length > 0 || o.sub.length > 0) && (
                      <div className="text-[10px] text-lo-silver leading-snug">{[...o.main, ...o.sub].join(' · ')}{o.secondaryTree ? ` (${o.tree} + ${o.secondaryTree})` : ''}</div>
                    )}
                    <div className="text-[10px] text-lo-silver/80 leading-snug">{o.why.map(why).join(' · ')}</div>
                    {bridge?.importBuild && o.pageIds && (
                      <button type="button" data-testid="overlay-import-runes" onClick={() => { const r = buildRunePagePayload(o.pageIds!, o.shards, championName); void doImport('runes', r.payload, r.shardsAssumed); }}
                        className="mt-1 px-2 py-0.5 rounded border border-lo-gold/50 text-lo-gold text-[10px] font-bold hover:bg-lo-gold/10">{t('ovl.import.runes')}</button>
                    )}
                  </div>
                </div>
              );
            });
            return (<>{els[0]}{els.length > 1 && (
              <details data-testid="overlay-rune-alts" className="rounded border border-white/10 bg-white/5">
                <summary className="cursor-pointer px-1.5 py-0.5 text-[10px] text-lo-silver">{t('ovl.alts', { n: els.length - 1 })}</summary>
                <div className="space-y-1.5 p-1">{els.slice(1)}</div>
              </details>
            )}</>); })()}
          </section>
          <section data-testid="overlay-items" className="space-y-1.5">
            {(() => {
              const bp = getBuildProvenance(source);
              return (
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-[10px] uppercase text-lo-silver/80">{t('ovl.items')}</h3>
                  <span data-testid="overlay-items-provenance" className={`text-[9px] font-mono ${bp.kind === 'ladder' ? 'text-emerald-300/90' : bp.kind === 'noData' ? 'text-rose-300/90' : 'text-amber-300/90'}`}>{t(bp.key, bp.params)}</span>
                </div>
              );
            })()}
            {res.builds.length === 0 && <div className="text-lo-silver">{items ? t('ovl.noData') : t('overlay.rec.loading')}</div>}
            {(() => { const els = res.builds.map((o) => (
              <div key={o.key} data-testid="overlay-item-option" className="rounded border border-white/10 bg-white/5 p-1.5 space-y-1">
                <div className="text-[10px] font-bold text-lo-gold">{t(`ovl.build.${o.key}` as TranslationKey)}{o.summary.length > 0 && <span className="text-lo-silver font-normal"> · {o.summary.slice(0, 3).map((n) => t(`ovl.need.${n}` as TranslationKey)).join(', ')}</span>}</div>
                <div className="flex flex-wrap gap-1">
                  {o.boots && items && <SafeImg src={itemIconUrl(items.version, String(o.boots.id))} alt={o.boots.name} title={o.boots.name} width={30} height={30} className="rounded border border-white/20" />}
                  {o.items.map((i, k) => items ? <SafeImg key={i.id} src={itemIconUrl(items.version, String(i.id))} alt={i.name} title={`${k + 1}. ${i.name}`} width={30} height={30} className="rounded border border-lo-gold/30" /> : null)}
                </div>
                <div className="text-[10px] text-lo-silver leading-snug">{[o.boots?.name, ...o.items.map((i) => i.name)].filter(Boolean).join(' → ')}</div>
                {o.items.some((i) => i.why.some((w) => w.code !== 'popular')) && (
                  <div className="text-[10px] text-lo-silver/80 leading-snug">{o.items.filter((i) => i.why.some((w) => w.code !== 'popular')).slice(0, 3).map((i) => `${i.name}: ${i.why.filter((w) => w.code !== 'popular').map(iWhy).filter(Boolean).join(', ')}`).join(' | ')}</div>
                )}
                {o.situational && o.situational.length > 0 && (
                  <div data-testid="overlay-item-situational" className="pt-1 border-t border-white/10 space-y-0.5">
                    <div className="text-[9px] uppercase text-lo-silver/75">{t('ovl.build.situational')}</div>
                    <div className="flex flex-wrap gap-1">
                      {o.situational.map((s) => {
                        const isTheory = s.evidence.provenance === 'THEORETICAL';
                        return (
                          <span
                            key={`${s.need}-${s.id}`}
                            data-provenance={s.evidence.provenance}
                            className={`inline-flex max-w-full flex-wrap items-center gap-1 px-1 py-0.5 rounded border text-[9px] ${
                              isTheory
                                ? 'border-dashed border-amber-400/50 bg-amber-500/5 text-amber-100'
                                : 'border-emerald-400/40 bg-emerald-500/5 text-emerald-100'
                            }`}
                          >
                            {items && <SafeImg src={itemIconUrl(items.version, String(s.id))} alt={s.name} width={16} height={16} className="rounded" />}
                            <span className="min-w-0 break-words">{s.name}</span>
                            <span className="text-lo-silver">({t(`ovl.need.${s.need}` as TranslationKey)}{s.isComponent ? ` · ${t('build.ev.component')}` : ''})</span>
                            <span className={`font-mono ${isTheory ? 'text-amber-300' : 'text-emerald-300'}`}>
                              {isTheory ? t('build.ev.theoretical') : t('build.ev.history', { pr: s.evidence.pickRate ?? 0, n: s.evidence.itemGamesWeighted })}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
                {o.uncoveredNeeds && o.uncoveredNeeds.length > 0 && (
                  <div data-testid="overlay-item-uncovered" className="text-[9px] text-lo-silver/70 italic">
                    {t('ovl.build.uncovered', { needs: o.uncoveredNeeds.map((n) => t(`ovl.need.${n}` as TranslationKey)).join(', ') })}
                  </div>
                )}
                {bridge?.importBuild && (
                  <button type="button" data-testid="overlay-import-items" onClick={() => void doImport('items', buildItemSetPayload({ championId, role, title: `${championName} ${role}`, boots: o.boots?.id ?? null, core: o.items.map((i) => i.id) }))}
                    className="px-2 py-0.5 rounded border border-lo-gold/50 text-lo-gold text-[10px] font-bold hover:bg-lo-gold/10">{t('ovl.import.items')}</button>
                )}
              </div>
            ));
            return (<>{els[0]}{els.length > 1 && (
              <details data-testid="overlay-item-alts" className="rounded border border-white/10 bg-white/5">
                <summary className="cursor-pointer px-1.5 py-0.5 text-[10px] text-lo-silver">{t('ovl.alts', { n: els.length - 1 })}</summary>
                <div className="space-y-1.5 p-1">{els.slice(1)}</div>
              </details>
            )}</>); })()}
            {msg && <div role="status" data-testid="overlay-import-msg" className={`text-[10px] font-bold ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</div>}
            <div className="text-[9px] text-lo-silver/60">{t('ovl.note')}</div>
          </section>
        </>
      )}
    </div>
  );
}
