/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Proveedor de datos op.gg (segunda fuente, no oficial). NO requiere API key de Riot: la URL se construye sola
 * a partir de región + GameName + TAG (https://op.gg/es/lol/summoners/<region>/<Nombre>-<TAG>).
 *
 * Honestidad de datos: se extrae SOLO lo que la página publica en su HTML (meta description / texto visible):
 * rango y récord clasificatoria y los campeones más jugados con victorias/derrotas. Si op.gg cambia el formato,
 * bloquea al servidor o el jugador no existe, se devuelve un error explícito; nunca datos inventados.
 * Los datos se marcan como NO verificados (fuente externa) en la app.
 */

export interface OpggChampionRow {
  championName: string;
  games: number;
  wins: number;
  losses: number;
}

export interface OpggRankInfo {
  label: string;
  lp: number | null;
  wins: number | null;
  losses: number | null;
}

export interface OpggProfile {
  source: 'OPGG';
  profileUrl: string;
  fetchedAt: string;
  displayName: string;
  rank: OpggRankInfo | null;
  champions: OpggChampionRow[];
  notes: string[];
}

export class OpggError extends Error {
  constructor(public code: string, message: string, public status = 502) {
    super(message);
  }
}

/** Región de la app (plataforma Riot) → segmento de op.gg. */
const REGION_SLUG: Record<string, string> = {
  LA2: 'las', LA1: 'lan', NA1: 'na', BR1: 'br', EUW1: 'euw', EUN1: 'eune', KR: 'kr', JP1: 'jp', TR1: 'tr', RU: 'ru',
  OC1: 'oce', ME1: 'me', SG2: 'sg', TW2: 'tw', VN2: 'vn', PH2: 'ph', TH2: 'th',
};
const KNOWN_SLUGS = new Set(Object.values(REGION_SLUG));

export function opggRegionSlug(region: string): string | null {
  const r = String(region || '').trim();
  if (KNOWN_SLUGS.has(r.toLowerCase())) return r.toLowerCase();
  return REGION_SLUG[r.toUpperCase()] || null;
}

export function buildOpggProfileUrl(region: string, gameName: string, tagLine: string): string {
  const slug = opggRegionSlug(region);
  if (!slug) throw new OpggError('BAD_REGION', `Región no soportada para op.gg: ${region}`, 400);
  const name = String(gameName || '').trim();
  const tag = String(tagLine || '').trim().replace(/^#/, '');
  if (!name || !tag || name.length > 32 || tag.length > 10 || /[\/\\?#]/.test(name + tag)) {
    throw new OpggError('BAD_RIOT_ID', 'Riot ID inválido (GameName#TAG).', 400);
  }
  return `https://op.gg/es/lol/summoners/${slug}/${encodeURIComponent(name)}-${encodeURIComponent(tag)}`;
}

const decodeEntities = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

export function extractMetaDescription(html: string): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const t of tags) {
    if (/(?:name|property)\s*=\s*["'](?:og:)?description["']/i.test(t)) {
      const m = t.match(/content\s*=\s*"([^"]*)"/i) || t.match(/content\s*=\s*'([^']*)'/i);
      if (m) return decodeEntities(m[1]).trim();
    }
  }
  return null;
}

const WL = /(\d+)\s*(?:Victorias?|Wins?|W)\b\s*(\d+)\s*(?:Derrotas?|Loss(?:es)?|L)\b/i;

/**
 * Formato observado en la meta description de op.gg (es):
 *  "Zeet66#LAS / Bronce 2 0 LP / 12Victoria 14Derrota Tasa de victoria 46% / Seraphine - 10Victoria 5Derrota Tasa de victoria 67% / ..."
 * También acepta la variante en inglés (Win/Loss, "Win rate").
 */
export function parseOpggMetaDescription(desc: string): Pick<OpggProfile, 'displayName' | 'rank' | 'champions'> {
  const parts = desc.split(/\s\/\s/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) throw new OpggError('PARSE', 'La descripción de op.gg está vacía.');
  const displayName = parts[0];
  let rank: OpggRankInfo | null = null;
  const champions: OpggChampionRow[] = [];
  const seen = new Set<string>();

  for (const part of parts.slice(1)) {
    const champ = part.match(/^(.+?)\s+-\s+(.*)$/);
    if (champ) {
      const wl = champ[2].match(WL);
      if (wl) {
        const wins = Number(wl[1]);
        const losses = Number(wl[2]);
        const name = champ[1].trim();
        if (wins + losses > 0 && !seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          champions.push({ championName: name, games: wins + losses, wins, losses });
        }
      }
      continue;
    }
    const lp = part.match(/^(.*?)\s+(\d+)\s*LP\b/i);
    if (lp && !rank) {
      rank = { label: lp[1].trim(), lp: Number(lp[2]), wins: null, losses: null };
      continue;
    }
    const wl = part.match(WL);
    if (wl && rank && rank.wins === null) {
      rank.wins = Number(wl[1]);
      rank.losses = Number(wl[2]);
    }
  }
  return { displayName, rank, champions };
}

export type OpggFetch = (url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => Promise<{
  status: number;
  text: () => Promise<string>;
}>;

export interface OpggServiceOptions {
  fetchFn?: OpggFetch;
  nowFn?: () => number;
  timeoutMs?: number;
  cacheTtlMs?: number;
}

export function createOpggService(opts: OpggServiceOptions = {}) {
  const fetchFn: OpggFetch = opts.fetchFn ?? ((url, init) => fetch(url, init) as any);
  const now = opts.nowFn ?? Date.now;
  const timeoutMs = opts.timeoutMs ?? 12_000;
  const ttl = opts.cacheTtlMs ?? 5 * 60_000;
  const cache = new Map<string, { at: number; value: OpggProfile }>();

  async function getProfile(p: { region: string; gameName: string; tagLine: string; forceRefresh?: boolean }): Promise<OpggProfile> {
    const url = buildOpggProfileUrl(p.region, p.gameName, p.tagLine);
    const hit = cache.get(url);
    if (hit && !p.forceRefresh && now() - hit.at < ttl) return hit.value;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let status = 0;
    let html = '';
    try {
      const res = await fetchFn(url, {
        signal: ctrl.signal,
        headers: {
          'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
          accept: 'text/html,application/xhtml+xml',
          'accept-language': 'es-AR,es;q=0.9,en;q=0.5',
        },
      });
      status = res.status;
      html = await res.text();
    } catch (e: any) {
      throw new OpggError('UNREACHABLE', e?.name === 'AbortError' ? 'op.gg no respondió a tiempo.' : 'No se pudo conectar con op.gg.', 502);
    } finally {
      clearTimeout(timer);
    }
    if (status === 404) throw new OpggError('NOT_FOUND', 'op.gg no encontró ese Riot ID en esa región.', 404);
    if (status === 403 || status === 429 || status === 503) {
      throw new OpggError('BLOCKED', `op.gg rechazó la consulta del servidor (HTTP ${status}). Probá más tarde o pegá la tabla manualmente.`, 502);
    }
    if (status < 200 || status >= 300) throw new OpggError('UPSTREAM', `op.gg respondió HTTP ${status}.`, 502);

    const desc = extractMetaDescription(html);
    if (!desc || !desc.includes('#')) {
      throw new OpggError('PARSE', 'No se pudo leer el perfil de op.gg (formato cambiado o perfil sin datos).', 502);
    }
    const parsed = parseOpggMetaDescription(desc);
    const notes: string[] = [];
    if (parsed.champions.length === 0) notes.push('op.gg no publicó campeones para este perfil.');
    notes.push('op.gg publica en su resumen solo los campeones más jugados de clasificatoria; no es el historial completo.');
    const value: OpggProfile = {
      source: 'OPGG',
      profileUrl: url,
      fetchedAt: new Date(now()).toISOString(),
      ...parsed,
      notes,
    };
    cache.set(url, { at: now(), value });
    return value;
  }

  return { getProfile };
}
