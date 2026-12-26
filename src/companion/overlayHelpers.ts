import type { Role } from '../types';
import type { CompanionState } from './lcuMapper';
import type { HistoryEntry } from './historyStore';

export const ROLE_ORDER: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

/**
 * Places allies into the 5 canonical role slots without duplicating or dropping anyone.
 * Allies with unique valid roles take their role slot; allies with duplicate roles (mid-trade)
 * or null/missing roles (ARAM, Arena, partial sessions) fill the remaining open slots in order.
 */
export function orderAlliesByRole<T extends Pick<CompanionState['allies'][number], 'role'>>(allies: readonly T[]): (T | undefined)[] {
  const slots: (T | undefined)[] = [undefined, undefined, undefined, undefined, undefined];
  const unplaced: T[] = [];

  for (const ally of allies) {
    const idx = ally.role ? ROLE_ORDER.indexOf(ally.role) : -1;
    if (idx >= 0 && slots[idx] === undefined) {
      slots[idx] = ally;
    } else {
      unplaced.push(ally);
    }
  }

  let next = 0;
  for (const ally of unplaced) {
    while (next < slots.length && slots[next] !== undefined) next++;
    if (next >= slots.length) break;
    slots[next] = ally;
    next++;
  }

  return slots;
}

/**
 * Localized role label using existing i18n keys (avoids hardcoded Spanish "JUNGLA" in EN UI).
 */
export function roleLabel(
  role: Role,
  t: (key: 'profile.role.JUNGLE') => string,
  style: 'upper' | 'title' = 'upper',
): string {
  if (role === 'JUNGLE') {
    const translated = t('profile.role.JUNGLE');
    return style === 'upper' ? translated.toUpperCase() : translated;
  }
  if (style === 'upper') return role;
  if (role === 'ADC') return 'ADC';
  return role.charAt(0) + role.slice(1).toLowerCase();
}

/** Cheap signature of local history used to skip redundant React state bumps. */
export function historySignature(entries: readonly Pick<HistoryEntry, 'matchId' | 'puuid' | 'ts' | 'analysis'>[]): string {
  let analyzed = 0;
  for (const e of entries) if (e.analysis) analyzed++;
  const head = entries[0];
  return `${entries.length}|${analyzed}|${head?.matchId ?? ''}|${head?.puuid ?? ''}|${head?.ts ?? 0}`;
}
