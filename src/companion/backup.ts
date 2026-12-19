import { mergeHistory, type HistoryEntry } from './historyStore';
import { normalizeNotes, type MatchupNotes } from './matchupNotes';

/** Respaldo local: historial de partidas y notas por matchup (sin claves ni cuentas). */
export const BACKUP_MAX_BYTES = 8 * 1024 * 1024;
export interface Backup { app: 'draftmaster'; kind: 'backup'; version: 1; createdAt: number; history: HistoryEntry[]; notes: MatchupNotes }
export type BackupError = 'too-big' | 'invalid-json' | 'not-a-backup' | 'newer-version';

export function buildBackup(history: HistoryEntry[], notes: MatchupNotes, now = Date.now()): Backup {
  return { app: 'draftmaster', kind: 'backup', version: 1, createdAt: now, history, notes };
}

export const backupFileName = (now = new Date()): string => `draftmaster-respaldo-${now.toISOString().slice(0, 10)}.json`;

const isEntry = (e: unknown): e is HistoryEntry => {
  const o = e as Record<string, unknown> | null;
  return !!o && typeof o === 'object' && typeof o.matchId === 'string' && o.matchId.length > 0 && o.matchId.length < 80 && typeof o.ts === 'number' && Number.isFinite(o.ts)
    && typeof o.win === 'boolean' && typeof o.source === 'string';
};

/** Valida un archivo de respaldo: descarta entradas inválidas en vez de rechazar todo. */
export function parseBackup(text: string): { ok: true; history: HistoryEntry[]; notes: MatchupNotes; skipped: number } | { ok: false; error: BackupError } {
  if (text.length > BACKUP_MAX_BYTES) return { ok: false, error: 'too-big' };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: 'invalid-json' }; }
  const o = raw as Record<string, unknown> | null;
  if (!o || typeof o !== 'object' || o.app !== 'draftmaster' || o.kind !== 'backup' || !Array.isArray(o.history)) return { ok: false, error: 'not-a-backup' };
  if (typeof o.version === 'number' && o.version > 1) return { ok: false, error: 'newer-version' };
  const history = o.history.filter(isEntry);
  return { ok: true, history, notes: normalizeNotes(o.notes), skipped: o.history.length - history.length };
}

/** Importar suma lo del archivo a lo que ya hay (nunca borra): historial con la misma fusión de siempre y notas gana la más reciente. */
export function applyBackup(cur: { history: HistoryEntry[]; notes: MatchupNotes }, inc: { history: HistoryEntry[]; notes: MatchupNotes }): { history: HistoryEntry[]; notes: MatchupNotes; addedGames: number; addedNotes: number } {
  const history = mergeHistory(cur.history, inc.history);
  const keys = new Set(cur.history.map((e) => `${e.matchId}#${e.puuid ?? ''}`));
  const addedGames = history.filter((e) => !keys.has(`${e.matchId}#${e.puuid ?? ''}`)).length;
  const notes: MatchupNotes = { ...cur.notes };
  let addedNotes = 0;
  for (const [k, v] of Object.entries(inc.notes)) {
    if (!notes[k]) { notes[k] = v; addedNotes++; } else if (v.updatedAt > notes[k].updatedAt) notes[k] = v;
  }
  return { history, notes, addedGames, addedNotes };
}
