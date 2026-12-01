/** Comparación de dos drafts guardados: valor del motor (línea, composición, global) desde el punto de vista del azul. */
import type { DraftState, Role } from '../types';
import { realizedValue } from '../engines/decision/evaluator';
import type { MatchRecord } from './types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export interface RecordEvaluation { complete: boolean; lane: number; comp: number; overall: number; blue: (string | null)[]; red: (string | null)[] }

export function evaluateRecord(m: Pick<MatchRecord, 'participants' | 'blueBans' | 'redBans'>): RecordEvaluation | null {
  const pick = (side: 'BLUE' | 'RED') => ROLES.map((role) => m.participants.find((p) => p.side === side && p.role === role)?.championId ?? null);
  const blue = pick('BLUE'), red = pick('RED');
  const slots = (ids: (string | null)[]) => ROLES.map((role, i) => ({ championId: ids[i], role, isAssigned: Boolean(ids[i]) }));
  const draft = { bluePicks: slots(blue), redPicks: slots(red), blueBans: [], redBans: [], turnIndex: 20, playerSide: 'BLUE' } as unknown as DraftState;
  if (![...blue, ...red].some(Boolean)) return null;
  try {
    const v = realizedValue(draft, 'BLUE');
    return { complete: [...blue, ...red].every(Boolean), lane: v.lane, comp: v.comp, overall: v.overall, blue, red };
  } catch { return null; }
}

export interface RecordComparison { a: RecordEvaluation; b: RecordEvaluation; dOverall: number; dLane: number; dComp: number; shared: string[] }
export function compareRecords(x: MatchRecord, y: MatchRecord): RecordComparison | null {
  const a = evaluateRecord(x), b = evaluateRecord(y);
  if (!a || !b) return null;
  const ids = (e: RecordEvaluation) => new Set([...e.blue, ...e.red].filter(Boolean) as string[]);
  const sb = ids(b);
  return { a, b, dOverall: b.overall - a.overall, dLane: b.lane - a.lane, dComp: b.comp - a.comp, shared: [...ids(a)].filter((c) => sb.has(c)).sort() };
}
