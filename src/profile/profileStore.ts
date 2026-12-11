/** Perfil activo y búsquedas recientes (localStorage). Una cuenta se identifica por PUUID; nombre/tag/región son para mostrar y reconsultar. */
import type { RiotRegion } from '../teamPrep/types';

export interface ProfileRef { puuid: string; gameName: string; tagLine: string; region: RiotRegion; iconId?: number | null; level?: number | null }
const ACTIVE = 'dm_profile_active_v1', RECENT = 'dm_profile_recent_v1', MAX_RECENT = 8;
interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }
const def = (): Store | null => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } };
const parse = <T,>(raw: string | null | undefined, fb: T): T => { try { return raw ? (JSON.parse(raw) as T) : fb; } catch { return fb; } };
const valid = (p: unknown): p is ProfileRef => !!p && typeof (p as ProfileRef).puuid === 'string' && typeof (p as ProfileRef).gameName === 'string' && typeof (p as ProfileRef).region === 'string';

export function loadActiveProfile(s: Store | null = def()): ProfileRef | null { const p = parse<unknown>(s?.getItem(ACTIVE), null); return valid(p) ? p : null; }
export function loadRecentProfiles(s: Store | null = def()): ProfileRef[] { const a = parse<unknown[]>(s?.getItem(RECENT), []); return Array.isArray(a) ? a.filter(valid) : []; }
export function setActiveProfile(p: ProfileRef, s: Store | null = def()): ProfileRef[] {
  const recents = [p, ...loadRecentProfiles(s).filter((x) => x.puuid !== p.puuid)].slice(0, MAX_RECENT);
  try { s?.setItem(ACTIVE, JSON.stringify(p)); s?.setItem(RECENT, JSON.stringify(recents)); } catch { /* sin almacenamiento */ }
  return recents;
}
/** Cuenta Riot#TAG → partes; acepta espacios y "#" múltiples (el tag es lo posterior al último #). */
export function parseRiotId(input: string): { gameName: string; tagLine: string } | null {
  const s = input.trim(); const i = s.lastIndexOf('#'); if (i <= 0 || i === s.length - 1) return null;
  const gameName = s.slice(0, i).trim(), tagLine = s.slice(i + 1).trim();
  return gameName.length >= 1 && gameName.length <= 16 && /^[\p{L}\p{N}]{2,5}$/u.test(tagLine) ? { gameName, tagLine } : null;
}

const OWN_KEY = 'dm_profile_own_v1';
/** Cuenta propia: se abre siempre al entrar. Por defecto Zeet66#LAS (pedido del dueño de la app). */
export const DEFAULT_OWN: Pick<ProfileRef, 'gameName' | 'tagLine' | 'region'> & { puuid?: string } = { gameName: 'Zeet66', tagLine: 'LAS', region: 'LA2' };
export function loadOwnProfile(): Pick<ProfileRef, 'gameName' | 'tagLine' | 'region'> & { puuid?: string } {
  try {
    const o = JSON.parse(localStorage.getItem(OWN_KEY) || 'null');
    if (o && typeof o.gameName === 'string' && typeof o.tagLine === 'string' && typeof o.region === 'string') return o;
  } catch { /* usa el valor por defecto */ }
  return DEFAULT_OWN;
}
export function saveOwnProfile(p: Pick<ProfileRef, 'gameName' | 'tagLine' | 'region' | 'puuid'>): void {
  try { localStorage.setItem(OWN_KEY, JSON.stringify({ gameName: p.gameName, tagLine: p.tagLine, region: p.region, puuid: p.puuid })); } catch { /* sin almacenamiento */ }
}
