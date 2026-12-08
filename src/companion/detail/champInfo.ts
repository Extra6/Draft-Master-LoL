/** Nombre visible y clases de un campeón a partir del id/clave Riot (MonkeyKing → Wukong, Fiddlesticks, etc.). */
import { OFFICIAL_173_CHAMPIONS } from '../../utils/officialChampionsData';
import type { MatchDetailPlayer } from '../matchDetailTypes';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const BY_KEY = new Map(OFFICIAL_173_CHAMPIONS.flatMap((c) => [[norm(c.id), c], [norm(c.name), c]] as const));

/** Si no está en el roster oficial se separa el camelCase de la clave Riot ("LeeSin" → "Lee Sin"). */
export function champName(p: { championName: string; championId?: string | null }): string {
  const c = BY_KEY.get(norm(p.championName)) ?? BY_KEY.get(norm(p.championId ?? ''));
  return c?.name ?? p.championName.replace(/([a-z])([A-Z])/g, '$1 $2');
}
export function champTags(p: { championName: string; championId?: string | null }): string[] {
  return (BY_KEY.get(norm(p.championName)) ?? BY_KEY.get(norm(p.championId ?? '')))?.tags ?? [];
}
