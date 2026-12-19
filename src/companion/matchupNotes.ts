/** Notas personales por cruce de campeones ("tú vs rival"), guardadas solo en este equipo. */
export const NOTES_KEY = 'dm_matchup_notes_v1';
export const MAX_NOTE_CHARS = 300;
export const MAX_NOTES = 200;

export type MatchupNotes = Record<string, { text: string; updatedAt: number }>;

export const noteKey = (you: string, enemy: string): string => `${you}|${enemy}`;

export function normalizeNotes(raw: unknown): MatchupNotes {
  const out: MatchupNotes = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^[A-Za-z0-9_'.&\- ]+\|[A-Za-z0-9_'.&\- ]+$/.test(k) || !v || typeof v !== 'object') continue;
    const o = v as Record<string, unknown>;
    const text = typeof o.text === 'string' ? o.text.slice(0, MAX_NOTE_CHARS) : '';
    if (!text.trim()) continue;
    out[k] = { text, updatedAt: typeof o.updatedAt === 'number' && Number.isFinite(o.updatedAt) ? o.updatedAt : 0 };
  }
  return capNotes(out);
}

/** Si se pasa del tope, se descartan las notas más antiguas. */
function capNotes(n: MatchupNotes): MatchupNotes {
  const keys = Object.keys(n);
  if (keys.length <= MAX_NOTES) return n;
  const keep = keys.sort((a, b) => n[b].updatedAt - n[a].updatedAt).slice(0, MAX_NOTES);
  return Object.fromEntries(keep.map((k) => [k, n[k]]));
}

/** Devuelve las notas con `key` actualizada (texto vacío = borrar). No modifica el original. */
export function setNote(notes: MatchupNotes, key: string, text: string, now = Date.now()): MatchupNotes {
  const next = { ...notes };
  const clean = text.slice(0, MAX_NOTE_CHARS);
  if (!clean.trim()) delete next[key]; else next[key] = { text: clean, updatedAt: now };
  return capNotes(next);
}

export function loadNotes(): MatchupNotes {
  try { return normalizeNotes(JSON.parse(localStorage.getItem(NOTES_KEY) || 'null')); } catch { return {}; }
}
export function saveNotes(n: MatchupNotes): void {
  try { localStorage.setItem(NOTES_KEY, JSON.stringify(n)); } catch { /* sin almacenamiento */ }
}
