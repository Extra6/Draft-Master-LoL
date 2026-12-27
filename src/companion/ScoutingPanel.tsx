import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import type { Champion } from '../types';
import type { RiotRegion, RiotMatchLogEntry, RiotMasteryEntry } from '../teamPrep/types';
import { syncRiotPlayer } from '../services/riotClient';
import { buildScoutReport, type ScoutReport, type ScoutTag } from './scouting';
import type { LiveGame, LivePlayer } from './liveGame';
import { SafeImg } from './SafeImg';
import { CARD_CLASS, Portrait } from './ui';
import { roleLabel } from './overlayHelpers';

export type ScoutFetcher = (p: LivePlayer, region: string) => Promise<{ matches: RiotMatchLogEntry[]; masteries: RiotMasteryEntry[] }>;

const REGIONS = new Set(['LA1', 'LA2', 'NA1', 'EUW1', 'EUN1', 'KR', 'BR1', 'JP1', 'OC1', 'TR1', 'RU']);
/** El cliente de LoL informa la región con nombres propios (EUW, NA, LAS…), distintos de los códigos de plataforma de la API de Riot. */
const REGION_ALIAS: Record<string, string> = { EUW: 'EUW1', EUNE: 'EUN1', NA: 'NA1', BR: 'BR1', JP: 'JP1', OCE: 'OC1', OC: 'OC1', TR: 'TR1', LAN: 'LA1', LAS: 'LA2' };
export function toPlatformRegion(region: string | null | undefined): string {
  const r = (region ?? '').trim().toUpperCase();
  return REGION_ALIAS[r] ?? r;
}
export type ScoutFailure = 'config' | 'auth' | 'rate' | 'region' | 'player' | 'network';
export function classifyScoutError(e: unknown): ScoutFailure {
  const code = (e as { code?: string } | null)?.code ?? '';
  const status = (e as { status?: number } | null)?.status ?? 0;
  if (code === 'RIOT_API_NOT_CONFIGURED') return 'config';
  if (code === 'RIOT_AUTH_ERROR' || status === 401 || status === 403) return 'auth';
  if (code === 'RIOT_RATE_LIMITED' || status === 429) return 'rate';
  if (code === 'RIOT_INVALID_REGION' || code === 'REGION_UNSUPPORTED') return 'region';
  if (code === 'RIOT_INVALID_PUUID' || code === 'RIOT_NOT_FOUND' || code === 'RIOT_SUMMONER_NOT_IN_REGION' || status === 404) return 'player';
  return 'network';
}

const realFetcher: ScoutFetcher = async (p, region) => {
  const r = await syncRiotPlayer({ puuid: p.puuid, region: region as RiotRegion, maxNewMatches: 12 });
  return { matches: r.newMatches, masteries: r.masteries };
};

const TAG_KEY: Record<ScoutTag, TranslationKey> = {
  OTP: 'overlay.tag.OTP', AUTOFILL: 'overlay.tag.AUTOFILL', ON_FIRE: 'overlay.tag.ON_FIRE', TILTED: 'overlay.tag.TILTED', DEATHPRONE: 'overlay.tag.DEATHPRONE',
  AGGRESSIVE: 'overlay.tag.AGGRESSIVE', NEW_PICK: 'overlay.tag.NEW_PICK', COMFORT_PICK: 'overlay.tag.COMFORT_PICK', PICK_WEAK: 'overlay.tag.PICK_WEAK', LOW_SAMPLE: 'overlay.tag.LOW_SAMPLE',
};
const ADV_KEY: Record<ScoutTag, TranslationKey> = {
  OTP: 'overlay.scout.adv.OTP', AUTOFILL: 'overlay.scout.adv.AUTOFILL', ON_FIRE: 'overlay.scout.adv.ON_FIRE', TILTED: 'overlay.scout.adv.TILTED', DEATHPRONE: 'overlay.scout.adv.DEATHPRONE',
  AGGRESSIVE: 'overlay.scout.adv.AGGRESSIVE', NEW_PICK: 'overlay.scout.adv.NEW_PICK', COMFORT_PICK: 'overlay.scout.adv.COMFORT_PICK', PICK_WEAK: 'overlay.scout.adv.PICK_WEAK', LOW_SAMPLE: 'overlay.scout.adv.LOW_SAMPLE',
};
const TAG_COLOR: Partial<Record<ScoutTag, string>> = { ON_FIRE: 'text-emerald-300', COMFORT_PICK: 'text-amber-300', OTP: 'text-amber-300', TILTED: 'text-sky-300', PICK_WEAK: 'text-sky-300', NEW_PICK: 'text-sky-300', DEATHPRONE: 'text-sky-300' };

const WHY_KEY: Record<ScoutFailure, TranslationKey> = {
  config: 'overlay.scout.why.config', auth: 'overlay.scout.why.auth', rate: 'overlay.scout.why.rate',
  region: 'overlay.scout.why.region', player: 'overlay.scout.why.player', network: 'overlay.scout.why.network',
};

type Entry = { status: 'loading' } | { status: 'error'; why: ScoutFailure } | { status: 'ok'; report: ScoutReport };

export default function ScoutingPanel({ game, champions, fetcher = realFetcher, demo = false }: { game: LiveGame; champions: Champion[]; fetcher?: ScoutFetcher; demo?: boolean }) {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const doneFor = useRef('');
  const byIdRef = useRef<Map<string, Champion>>(new Map());

  useEffect(() => {
    const sig = game.enemies.map((e) => e.puuid).join(',') + '|' + game.region;
    if (doneFor.current === sig) return;
    doneFor.current = sig;
    const region = toPlatformRegion(game.region);
    if (!REGIONS.has(region)) { setEntries(Object.fromEntries(game.enemies.map((e) => [e.puuid, { status: 'error', why: 'region' } as Entry]))); return; }
    setEntries(Object.fromEntries(game.enemies.map((e) => [e.puuid, { status: 'loading' } as Entry])));
    let cancelled = false;
    // De a 2 jugadores para no agotar el límite de la clave de Riot.
    (async () => {
      const queue = [...game.enemies];
      const worker = async () => {
        for (let p = queue.shift(); p && !cancelled; p = queue.shift()) {
          try {
            const { matches, masteries } = await fetcher(p, region);
            if (!cancelled) setEntries((prev) => ({ ...prev, [p.puuid]: { status: 'ok', report: buildScoutReport({ role: p.role, championId: p.championId, matches, masteries, nameOf: (id) => byIdRef.current.get(id.toLowerCase())?.name ?? id }) } }));
          } catch (e) {
            if (!cancelled) setEntries((prev) => ({ ...prev, [p.puuid]: { status: 'error', why: classifyScoutError(e) } }));
          }
        }
      };
      await Promise.all([worker(), worker()]);
    })();
    return () => { cancelled = true; doneFor.current = ''; };
  }, [game, fetcher]);

  const byId = useMemo(() => new Map(champions.map((c) => [c.id.toLowerCase(), c])), [champions]);
  byIdRef.current = byId;
  // Si Riot no responde para nadie, una sola línea con los rivales en vez de 5 tarjetas con el mismo error.
  const allFailed = game.enemies.length > 0 && game.enemies.every((e) => entries[e.puuid]?.status === 'error');
  if (allFailed) {
    return (
      <div data-testid="overlay-scouting" className="space-y-1.5">
        <div className="text-[10px] uppercase text-lo-silver/80">{t('overlay.scout.title')}</div>
        <div className="rounded border border-white/10 bg-white/5 p-1.5 flex items-center gap-2" data-testid="overlay-scout-unavailable">
          <div className="flex gap-1 shrink-0">
            {game.enemies.map((e) => {
              const champ = e.championId ? byId.get(e.championId.toLowerCase()) : undefined;
              return champ ? <SafeImg key={e.puuid} src={champ.image} alt={champ.name} width={22} height={22} className="rounded border border-white/20" /> : <div key={e.puuid} className="w-[22px] h-[22px] rounded bg-white/10" />;
            })}
          </div>
          <div className="text-[10px] text-amber-300 leading-snug">{t(WHY_KEY[(entries[game.enemies[0].puuid] as { why: ScoutFailure }).why])}</div>
        </div>
      </div>
    );
  }
  return (
    <div data-testid="overlay-scouting" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-lo-silver"><span aria-hidden className="h-3.5 w-1 rounded-full bg-lo-gold" />{t('overlay.scout.title')}</span>
        {demo && <span className="text-[11px] text-amber-300">{t('overlay.scout.demo')}</span>}
      </div>
      {game.enemies.map((e) => {
        const entry = entries[e.puuid];
        const champ = e.championId ? byId.get(e.championId.toLowerCase()) : undefined;
        return (
          <div key={e.puuid} className={`${CARD_CLASS} !p-3.5`} data-testid="overlay-scout-card">
            <div className="flex items-center gap-3">
              <Portrait champ={champ} size={48} />
              <div className="min-w-0 flex-1">
                <div className="font-bold truncate text-[14px]">{champ?.name ?? e.championId ?? '—'}{e.role ? ` · ${roleLabel(e.role, t, 'title')}` : ''}</div>
                {entry?.status === 'ok' && (
                  <div className="text-[12px] text-lo-silver">
                    {entry.report.winRate !== null && t('overlay.scout.record', { wr: Math.round(entry.report.winRate * 100), n: entry.report.games })}
                    {' · '}{t('overlay.scout.last5', { w: entry.report.last5.wins, l: entry.report.last5.losses })}
                    {entry.report.champGames > 0 && entry.report.champWinRate !== null && ` · ${t('overlay.scout.champ', { g: entry.report.champGames, wr: Math.round(entry.report.champWinRate * 100) })}`}
                  </div>
                )}
                {entry?.status === 'loading' && <div className="text-[10px] text-lo-silver">{t('overlay.scout.loading')}</div>}
                {entry?.status === 'error' && <div className="text-[10px] text-amber-300">{t(WHY_KEY[entry.why])}</div>}
              </div>
            </div>
            {entry?.status === 'ok' && (
              <>
                <div className="flex flex-wrap gap-1.5 mt-2.5" data-testid="overlay-scout-tags">
                  {entry.report.tags.map((tag) => <span key={tag} className={`px-2 py-0.5 rounded-full border border-white/15 bg-white/[0.04] text-[11px] ${TAG_COLOR[tag] ?? 'text-lo-beige'}`}>{t(TAG_KEY[tag])}</span>)}
                </div>
                {entry.report.advice.filter((a) => a.tag !== 'LOW_SAMPLE').slice(0, 2).map((a) => <div key={a.tag} className="mt-1.5 text-[12px] leading-snug text-lo-silver">→ {t(ADV_KEY[a.tag], a.params)}</div>)}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
