import type { SavedComposition } from '../types';

export const SAVED_COMPOSITIONS_STORAGE_KEY = 'draftmaster_saved_compositions_v1';

export function loadSavedComps(): SavedComposition[] {
  try {
    const raw = localStorage.getItem(SAVED_COMPOSITIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedComps(list: SavedComposition[]) {
  try {
    localStorage.setItem(SAVED_COMPOSITIONS_STORAGE_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore quota errors
  }
}
