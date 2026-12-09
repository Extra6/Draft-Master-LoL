import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type Key } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Castle,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Handshake,
  Pause,
  Play,
  ShoppingBag,
  Skull,
  Swords,
  Trash2,
} from 'lucide-react';
import { loadItemCatalog } from '../builds/itemCatalog';
import { useDdragon } from '../companion/detail/useDdragon';
import type { HistoryEntry } from '../companion/historyStore';
import { analyzePostGame, type PostGameMatchInput } from '../companion/postGame';
import { useTranslation, type TranslationKey } from '../i18n';
import { getChampIconFallbackUrl } from '../services/lolService';
import {
  adjacentVodMoment,
  countVodFilters,
  extractVodMoments,
  filterVodMoments,
  type VodItemMeta,
  type VodMoment,
  type VodMomentFilter,
  type VodMomentKind,
} from './vodMoments';
import {
  addNote,
  formatTimestamp,
  loadNotes,
  NOTE_TAGS,
  parseTimestamp,
  removeNote,
  saveNotes,
  videoTimeFor,
  type NoteTag,
  type VodNote,
} from './vodReview';

export interface VodReviewPanelProps {
  entry: HistoryEntry;
  match: PostGameMatchInput | null;
  matchOptions: HistoryEntry[];
  onSelectMatch: (matchId: string) => void;
  loadingMatch?: boolean;
  matchError?: string | null;
}

const SPEEDS = [0.5, 1, 1.5, 2] as const;
const FILTERS: VodMomentFilter[] = ['ALL', 'DEATHS', 'KILLS', 'OBJECTIVES', 'ITEMS', 'NOTES'];
const fmtDate = (ts: number) => new Date(ts).toLocaleDateString(undefined, { day: '2-digit', month: 'short' });

function ChampAvatar({
  name,
  url,
  size = 26,
  highlight = false,
}: {
  key?: Key;
  name?: string;
  url: string | null;
  size?: number;
  highlight?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [url, name]);
  const label = name || '?';
  const src = !broken && url ? url : getChampIconFallbackUrl(label);
  return (
    <img
      src={src}
      alt={label}
      title={label}
      width={size}
      height={size}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={`rounded border ${highlight ? 'border-lo-gold' : 'border-white/20'} shrink-0 object-cover`}
    />
  );
}

function ItemAvatar({
  itemId,
  itemName,
  url,
  size = 26,
}: {
  itemId?: number;
  itemName?: string;
  url: string | null;
  size?: number;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [url, itemId]);
  if (!url || broken) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded border border-violet-400/40 bg-violet-400/15 flex items-center justify-center shrink-0"
        title={itemName}
      >
        <ShoppingBag className="w-3.5 h-3.5 text-violet-300" />
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={itemName || `#${itemId ?? 0}`}
      title={itemName}
      width={size}
      height={size}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="rounded border border-violet-400/50 shrink-0 object-cover"
    />
  );
}

function MomentTypeIcon({ kind, className = 'w-3.5 h-3.5' }: { kind: VodMomentKind; className?: string }) {
  switch (kind) {
    case 'COSTLY_DEATH':
      return <AlertTriangle className={`${className} text-red-400`} />;
    case 'DEATH':
    case 'MISTAKE':
      return <Skull className={`${className} text-red-300`} />;
    case 'KILL':
      return <Swords className={`${className} text-emerald-300`} />;
    case 'ASSIST':
      return <Handshake className={`${className} text-sky-300`} />;
    case 'TOWER':
      return <Castle className={`${className} text-amber-300`} />;
    case 'ELITE':
      return <Flame className={`${className} text-lo-gold`} />;
    case 'PURCHASE':
      return <ShoppingBag className={`${className} text-violet-300`} />;
    case 'NOTE':
      return <Bookmark className={`${className} text-lo-gold`} />;
  }
}

function markerStyle(kind: VodMomentKind): string {
  switch (kind) {
    case 'COSTLY_DEATH':
      return 'bg-red-500 border-amber-300 ring-2 ring-red-400/50 text-white';
    case 'DEATH':
    case 'MISTAKE':
      return 'bg-red-400/90 border-red-200 text-black';
    case 'KILL':
      return 'bg-emerald-400 border-emerald-200 text-black';
    case 'ASSIST':
      return 'bg-sky-400 border-sky-200 text-black';
    case 'TOWER':
      return 'bg-amber-400 border-amber-200 text-black';
    case 'ELITE':
      return 'bg-lo-gold border-amber-100 text-black';
    case 'PURCHASE':
      return 'bg-violet-400 border-violet-200 text-black';
    case 'NOTE':
      return 'bg-lo-beige border-white text-black';
  }
}

function cardBorder(kind: VodMomentKind): string {
  switch (kind) {
    case 'COSTLY_DEATH':
      return 'border-red-400/70 bg-red-950/25';
    case 'DEATH':
    case 'MISTAKE':
      return 'border-red-400/35 bg-black/30';
    case 'KILL':
      return 'border-emerald-400/40 bg-black/30';
    case 'ASSIST':
      return 'border-sky-400/35 bg-black/30';
    case 'TOWER':
    case 'ELITE':
      return 'border-lo-gold/40 bg-black/30';
    case 'PURCHASE':
      return 'border-violet-400/35 bg-black/30';
    case 'NOTE':
      return 'border-white/25 bg-black/35';
  }
}

export function VodReviewPanel({
  entry,
  match,
  matchOptions,
  onSelectMatch,
  loadingMatch = false,
  matchError = null,
}: VodReviewPanelProps) {
  const { t } = useTranslation();
  const dd = useDdragon();
  const [itemMetaMap, setItemMetaMap] = useState<Map<number, VodItemMeta> | null>(null);
  const [notes, setNotes] = useState<VodNote[]>(() => loadNotes(entry.matchId));
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [offset, setOffset] = useState('0');
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [playing, setPlaying] = useState(false);
  const [nowSec, setNowSec] = useState(0);
  const [filter, setFilter] = useState<VodMomentFilter>('ALL');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tag, setTag] = useState<NoteTag>('MACRO');
  const [text, setText] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setNotes(loadNotes(entry.matchId));
    setActiveId(null);
  }, [entry.matchId]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    let alive = true;
    loadItemCatalog()
      .then((cat) => {
        if (!alive) return;
        const map = new Map<number, VodItemMeta>();
        for (const it of cat.items) {
          const numId = Number(it.id);
          if (Number.isFinite(numId) && numId > 0) {
            map.set(numId, { name: it.name, goldTotal: it.goldTotal, into: it.into });
          }
        }
        setItemMetaMap(map);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [speed, videoUrl]);

  const off = Number(offset) || 0;
  const matchAnalysis = useMemo(() => (match ? analyzePostGame(match) : null), [match]);
  const moments = useMemo(
    () => extractVodMoments({ entry, match, notes, items: itemMetaMap, analysis: matchAnalysis }),
    [entry, match, notes, itemMetaMap, matchAnalysis],
  );
  const counts = useMemo(() => countVodFilters(moments), [moments]);
  const visible = useMemo(() => filterVodMoments(moments, filter), [moments, filter]);

  const totalSec = useMemo(
    () => Math.max(match?.durationSec ?? 0, entry.durationSec, moments.at(-1)?.sec ?? 0, 60),
    [match?.durationSec, entry.durationSec, moments],
  );

  const gameSecNow = useCallback(
    () => Math.max(0, Math.round((videoRef.current?.currentTime ?? 0) - off)),
    [off],
  );

  const jumpToMoment = useCallback(
    (m: VodMoment) => {
      setActiveId(m.id);
      if (videoRef.current) {
        videoRef.current.currentTime = videoTimeFor(m.sec, off);
        setNowSec(m.sec);
      }
    },
    [off],
  );

  const seekBy = useCallback(
    (deltaSec: number) => {
      const v = videoRef.current;
      if (!v) return;
      const next = Math.max(0, v.currentTime + deltaSec);
      v.currentTime = Number.isFinite(v.duration) ? Math.min(v.duration, next) : next;
      setNowSec(Math.max(0, Math.round(v.currentTime - off)));
    },
    [off],
  );

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === 'ArrowLeft') {
        if (!videoRef.current) return;
        ev.preventDefault();
        seekBy(-5);
      } else if (ev.key === 'ArrowRight') {
        if (!videoRef.current) return;
        ev.preventDefault();
        seekBy(5);
      } else if (ev.key === 'j' || ev.key === 'J') {
        if (!videoRef.current) return;
        ev.preventDefault();
        seekBy(-10);
      } else if (ev.key === 'k' || ev.key === 'K') {
        if (!videoRef.current) return;
        ev.preventDefault();
        togglePlay();
      } else if (ev.key === 'l' || ev.key === 'L') {
        if (!videoRef.current) return;
        ev.preventDefault();
        seekBy(10);
      } else if (ev.key === ',') {
        const prev = adjacentVodMoment(visible, nowSec, -1, activeId);
        if (prev) {
          ev.preventDefault();
          jumpToMoment(prev);
        }
      } else if (ev.key === '.') {
        const next = adjacentVodMoment(visible, nowSec, 1, activeId);
        if (next) {
          ev.preventDefault();
          jumpToMoment(next);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, nowSec, activeId, jumpToMoment, seekBy, togglePlay]);

  const persist = (next: VodNote[]) => {
    setNotes(next);
    saveNotes(entry.matchId, next);
  };

  const handleAddNote = (ev: FormEvent) => {
    ev.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    const firstTok = trimmed.split(/\s+/)[0] ?? '';
    const parsed = !videoUrl ? parseTimestamp(firstTok) : null;
    const sec = videoUrl ? gameSecNow() : (parsed ?? 0);
    const body = parsed !== null ? trimmed.slice(firstTok.length).trim() : trimmed;
    const next = addNote(notes, sec, tag, body);
    persist(next);
    setText('');
  };

  const laneLabel = (lane?: string) => {
    if (!lane) return '';
    if (lane.includes('TOP')) return 'Top';
    if (lane.includes('MID')) return 'Mid';
    if (lane.includes('BOT')) return 'Bot';
    return lane;
  };

  const eliteLabel = (kind?: VodMoment['eliteKind']) => {
    if (!kind) return '';
    return t(`vod.elite.${kind}` as TranslationKey);
  };

  /** Texto de la muerte en el idioma de la interfaz (contexto, intercambio y consecuencias). */
  const deathNote = (m: VodMoment) => {
    const d = m.death!;
    const ctx = t(`vod.death.ctx.${d.context}` as TranslationKey, { n: d.attackers });
    const cons = d.consequences.filter((c) => c.kind === 'ELITE_LOST' || c.kind === 'TOWER_LOST').map((c) => c.kind === 'ELITE_LOST'
      ? t('vod.death.elite', { s: c.delaySec, o: eliteLabel(c.monster as VodMoment['eliteKind']) })
      : t(c.inhibitor ? 'vod.death.inhib' : 'vod.death.tower', { s: c.delaySec }));
    return `${ctx}, ${t(d.traded ? 'vod.death.traded' : 'vod.death.untraded')} — ${cons.length ? cons.join('; ') : t('vod.death.noLoss')}.`;
  };

  const momentHeading = (m: VodMoment) => {
    if (m.kind === 'COSTLY_DEATH') return t('vod.kind.COSTLY_DEATH');
    if (m.kind === 'DEATH') return t('vod.kind.DEATH');
    if (m.kind === 'KILL') return t('vod.kind.KILL');
    if (m.kind === 'ASSIST') return t('vod.kind.ASSIST');
    if (m.kind === 'TOWER') return t(m.towerLost ? 'vod.towerLost' : 'vod.towerTaken');
    if (m.kind === 'ELITE') return t(m.allyTeam === false ? 'vod.eliteLost' : 'vod.eliteTaken', { o: eliteLabel(m.eliteKind) });
    if (m.kind === 'PURCHASE') return t('vod.kind.PURCHASE');
    if (m.kind === 'MISTAKE') return t('vod.kind.MISTAKE');
    return m.tag ? t(`vod.tag.${m.tag}` as TranslationKey) : t('vod.kind.NOTE');
  };

  const ticks = useMemo(() => {
    const step = totalSec > 2400 ? 600 : 300;
    const arr: number[] = [];
    for (let s = 0; s <= totalSec; s += step) arr.push(s);
    if (arr[arr.length - 1] < totalSec) arr.push(totalSec);
    return arr;
  }, [totalSec]);

  return (
    <div className="space-y-4" data-testid="hist-vod">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-bold text-lo-gold uppercase">{t('vod.title')}</h2>
          <p className="text-xs text-lo-silver">{t('vod.intro')}</p>
        </div>
        {loadingMatch && <span className="text-[11px] text-lo-silver">{t('vod.loadingMatch')}</span>}
        {!loadingMatch && matchError && <span className="text-[11px] text-amber-300">{t('vod.matchPartial')}</span>}
      </div>

      {/* Selector de partida, carga local de video y controles de reproducción */}
      <div className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-lo-silver">
            <span className="whitespace-nowrap">{t('vod.pickMatch')}</span>
            <select
              data-testid="vod-match"
              className="bg-black/50 border border-white/20 rounded px-2 py-1 text-lo-beige"
              value={entry.matchId}
              onChange={(e) => onSelectMatch(e.target.value)}
            >
              {matchOptions.map((e) => (
                <option key={e.matchId} value={e.matchId}>
                  {fmtDate(e.ts)} · {e.championId} · {e.win ? 'W' : 'L'}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-lo-silver">
            <span className="whitespace-nowrap">{t('vod.file')}</span>
            <input
              data-testid="vod-file"
              type="file"
              accept="video/*"
              className="text-xs text-lo-beige file:mr-2 file:px-2 file:py-1 file:rounded file:border file:border-white/20 file:bg-black/50 file:text-lo-gold file:text-xs"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setVideoUrl((prev) => {
                    if (prev) URL.revokeObjectURL(prev);
                    return URL.createObjectURL(f);
                  });
                }
              }}
            />
          </label>
          <label className="flex items-center gap-1.5 text-lo-silver">
            <span className="whitespace-nowrap">{t('vod.offset')}</span>
            <input
              data-testid="vod-offset"
              className="w-16 bg-black/50 border border-white/20 rounded px-2 py-1 text-lo-beige tabular-nums"
              value={offset}
              onChange={(e) => setOffset(e.target.value)}
              inputMode="numeric"
            />
          </label>
          {videoUrl && (
            <button
              type="button"
              onClick={() => setOffset(String(Math.round(videoRef.current?.currentTime ?? 0)))}
              className="px-2 py-1 rounded border border-white/20 text-[11px] text-lo-silver hover:text-lo-gold whitespace-nowrap shrink-0"
            >
              {t('vod.syncHere')}
            </button>
          )}
        </div>

        {videoUrl ? (
          <div className="space-y-2">
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              className="w-full max-h-[380px] rounded bg-black"
              onLoadedMetadata={() => {
                if (videoRef.current) videoRef.current.playbackRate = speed;
              }}
              onTimeUpdate={() => setNowSec(gameSecNow())}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => seekBy(-5)}
                  aria-label={t('vod.back5')}
                  className="px-2 py-1 rounded border border-white/20 text-lo-silver hover:text-lo-gold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>-5s</span>
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={playing ? t('vod.pause') : t('vod.play')}
                  className="px-2.5 py-1 rounded border border-lo-gold/50 text-lo-gold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{playing ? t('vod.pause') : t('vod.play')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => seekBy(5)}
                  aria-label={t('vod.fwd5')}
                  className="px-2 py-1 rounded border border-white/20 text-lo-silver hover:text-lo-gold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>+5s</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <span className="ml-2 text-lo-silver tabular-nums">{t('vod.nowAt', { t: formatTimestamp(nowSec) })}</span>
              </div>
              <div className="flex items-center gap-1" role="group" aria-label={t('vod.speed')}>
                <span className="text-[11px] text-lo-silver mr-1">{t('vod.speed')}</span>
                {SPEEDS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    data-testid={`vod-speed-${sp}`}
                    onClick={() => setSpeed(sp)}
                    className={`px-2 py-0.5 rounded border text-[11px] tabular-nums whitespace-nowrap shrink-0 ${
                      speed === sp ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:text-lo-beige'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-dashed border-white/15 bg-black/20 px-3 py-2 text-xs text-lo-silver/85">
            <span>{t('vod.noVideo')}</span>
            <div className="flex items-center gap-1" role="group" aria-label={t('vod.speed')}>
              <span className="text-[11px] text-lo-silver mr-1">{t('vod.speed')}</span>
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  data-testid={`vod-speed-${sp}`}
                  onClick={() => setSpeed(sp)}
                  className={`px-2 py-0.5 rounded border text-[11px] tabular-nums whitespace-nowrap shrink-0 ${
                    speed === sp ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:text-lo-beige'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="text-[11px] text-lo-silver/75">{t('vod.shortcuts')}</div>
      </div>

      {/* Línea de tiempo visual horizontal con marcadores clicables */}
      <div className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-2" data-testid="vod-timeline">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-lo-gold uppercase">{t('vod.timelineTitle')}</span>
          <span className="text-[11px] text-lo-silver tabular-nums">
            {t('vod.momentsCount', { n: visible.length })} · {formatTimestamp(totalSec)}
          </span>
        </div>
        <div className="relative h-10 pt-3">
          <div className="relative h-3 rounded bg-white/10">
            {videoUrl && (
              <div
                className="absolute -top-1.5 w-0.5 h-6 bg-lo-gold z-10 pointer-events-none"
                style={{ left: `${Math.min(100, Math.max(0, (nowSec / totalSec) * 100))}%` }}
              />
            )}
            {visible.map((m) => {
              const leftPct = Math.min(99, Math.max(1, (m.sec / totalSec) * 100));
              const active = activeId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid="vod-marker"
                  onClick={() => jumpToMoment(m)}
                  aria-label={`${formatTimestamp(m.sec)} ${momentHeading(m)}`}
                  title={`${formatTimestamp(m.sec)} · ${momentHeading(m)}${m.label ? ` — ${m.label}` : ''}`}
                  style={{ left: `${leftPct}%` }}
                  className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border flex items-center justify-center transition-transform hover:scale-125 ${markerStyle(m.kind)} ${
                    active ? 'scale-125 ring-2 ring-white z-20' : 'z-10'
                  }`}
                >
                  <span className="sr-only">{formatTimestamp(m.sec)}</span>
                </button>
              );
            })}
          </div>
          <div className="relative h-4 mt-1 text-[10px] text-lo-silver/70 tabular-nums">
            {ticks.map((s) => (
              <span
                key={s}
                className="absolute -translate-x-1/2"
                style={{ left: `${Math.min(98, Math.max(2, (s / totalSec) * 100))}%` }}
              >
                {formatTimestamp(s)}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Formulario de notas con timestamp */}
      <form className="flex flex-wrap gap-2 items-center" onSubmit={handleAddNote}>
        <select
          data-testid="vod-tag"
          aria-label={t('vod.tagLabel')}
          className="bg-black/50 border border-white/20 rounded px-2 py-1 text-xs text-lo-beige"
          value={tag}
          onChange={(e) => setTag(e.target.value as NoteTag)}
        >
          {NOTE_TAGS.map((k) => (
            <option key={k} value={k}>
              {t(`vod.tag.${k}` as TranslationKey)}
            </option>
          ))}
        </select>
        <input
          data-testid="vod-note-text"
          className="flex-1 min-w-[200px] bg-black/50 border border-white/20 rounded px-2.5 py-1 text-xs text-lo-beige"
          placeholder={t('vod.noteText')}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          type="submit"
          data-testid="vod-add"
          className="px-3 py-1 rounded border border-lo-gold/50 text-lo-gold text-xs font-medium hover:bg-lo-gold/10 whitespace-nowrap shrink-0"
        >
          {t('vod.add')}
        </button>
      </form>

      {/* Filtros por tipo */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-lo-silver uppercase">{t('vod.points')}</div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('vod.points')}>
          {FILTERS.map((fl) => (
            <button
              key={fl}
              type="button"
              data-testid={`vod-filter-${fl}`}
              onClick={() => setFilter(fl)}
              className={`px-2.5 py-1 rounded border text-[11px] tabular-nums whitespace-nowrap shrink-0 ${
                filter === fl
                  ? 'border-lo-gold text-lo-gold bg-lo-gold/10'
                  : 'border-white/15 text-lo-silver hover:text-lo-beige'
              }`}
            >
              {t(`vod.filter.${fl}` as TranslationKey)} ({counts[fl]})
            </button>
          ))}
        </div>
      </div>

      {/* Tarjetas de momentos con iconos */}
      <div className="grid sm:grid-cols-2 gap-2" data-testid="vod-points">
        {visible.length === 0 ? (
          <div className="text-xs text-lo-silver/80 col-span-full rounded border border-white/10 bg-black/20 p-3">
            {t('vod.emptyFilter')}
          </div>
        ) : (
          visible.map((m) => {
            const isCombat = m.kind === 'KILL' || m.kind === 'DEATH' || m.kind === 'COSTLY_DEATH' || m.kind === 'ASSIST';
            const active = activeId === m.id;
            return (
              <div
                key={m.id}
                data-testid={`vod-moment-${m.kind}`}
                className={`rounded-lg border ${cardBorder(m.kind)} ${active ? 'ring-1 ring-lo-gold' : ''} p-2.5 space-y-1.5 text-xs`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => jumpToMoment(m)}
                      title={t('vod.jump')}
                      className="font-mono tabular-nums font-bold text-lo-gold underline hover:text-amber-200 whitespace-nowrap shrink-0"
                    >
                      {formatTimestamp(m.sec)}
                    </button>
                    <MomentTypeIcon kind={m.kind} />
                    <span className={`font-semibold truncate ${m.kind === 'COSTLY_DEATH' ? 'text-red-300' : 'text-lo-beige'}`}>
                      {momentHeading(m)}
                    </span>
                  </div>
                  {m.noteId && (
                    <button
                      type="button"
                      onClick={() => persist(removeNote(notes, m.noteId!))}
                      aria-label={t('vod.remove')}
                      className="text-red-300 hover:text-red-200 inline-flex items-center gap-1 text-[11px] whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{t('vod.remove')}</span>
                    </button>
                  )}
                </div>

                {isCombat && (
                  <div className="flex flex-wrap items-center gap-2">
                    {m.actorChamp && (
                      <div className="flex items-center gap-1">
                        <ChampAvatar name={m.actorChamp} url={dd.champUrl(m.actorChamp)} size={26} />
                        <span className="text-lo-beige/90">{m.actorChamp}</span>
                      </div>
                    )}
                    {m.actorChamp && m.targetChamp && <ArrowRight className="w-3.5 h-3.5 text-lo-silver shrink-0" />}
                    {m.targetChamp && (
                      <div className="flex items-center gap-1">
                        <ChampAvatar name={m.targetChamp} url={dd.champUrl(m.targetChamp)} size={26} highlight={m.kind === 'DEATH' || m.kind === 'COSTLY_DEATH'} />
                        <span className="text-lo-beige/90">{m.targetChamp}</span>
                      </div>
                    )}
                    {m.assistingChamps && m.assistingChamps.length > 0 && (
                      <div className="flex items-center gap-1 pl-1 border-l border-white/10">
                        <span className="text-[10px] text-lo-silver">{t('vod.assists')}</span>
                        {m.assistingChamps.map((ac, idx) => (
                          <ChampAvatar key={`${ac}-${idx}`} name={ac} url={dd.champUrl(ac)} size={20} />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {m.kind === 'PURCHASE' && (
                  <div className="flex items-center gap-2">
                    <ChampAvatar name={m.championName} url={m.championName ? dd.champUrl(m.championName) : null} size={24} />
                    <ItemAvatar itemId={m.itemId} itemName={m.itemName} url={m.itemId ? dd.itemUrl(m.itemId) : null} size={24} />
                    <span className="text-lo-beige font-medium truncate">{m.itemName ?? `#${m.itemId ?? 0}`}</span>
                  </div>
                )}

                {(m.kind === 'TOWER' || m.kind === 'ELITE') && (
                  <div className="flex flex-wrap items-center gap-2">
                    <ChampAvatar name={m.actorChamp ?? m.championName} url={(m.actorChamp ?? m.championName) ? dd.champUrl(m.actorChamp ?? m.championName!) : null} size={24} />
                    {m.kind === 'ELITE' && m.eliteKind === 'BARON_NASHOR' && <Crown className="w-3.5 h-3.5 text-violet-300 shrink-0" />}
                    <span className="text-lo-silver">
                      {m.kind === 'TOWER' ? `${laneLabel(m.laneType)}${m.actorChamp ? ` · ${m.actorChamp}` : ''}` : `${eliteLabel(m.eliteKind)}${m.actorChamp ? ` · ${m.actorChamp}` : ''}`}
                    </span>
                    {m.assistingChamps && m.assistingChamps.length > 0 && (
                      <div className="flex items-center gap-1">
                        {m.assistingChamps.map((ac, idx) => (
                          <ChampAvatar key={`${ac}-${idx}`} name={ac} url={dd.champUrl(ac)} size={18} />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {(m.kind === 'DEATH' || m.kind === 'COSTLY_DEATH') && (m.death || m.impactText) && (
                  <div className={`text-[11px] leading-snug ${m.kind === 'COSTLY_DEATH' ? 'text-amber-200' : 'text-lo-silver'}`}>
                    {m.death ? deathNote(m) : m.impactText}
                  </div>
                )}

                {(m.kind === 'NOTE' || m.kind === 'MISTAKE') && (
                  <div className="flex items-center gap-2">
                    <ChampAvatar name={m.championName} url={m.championName ? dd.champUrl(m.championName) : null} size={22} />
                    <span className="text-lo-beige/90 break-words">{m.label}</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
