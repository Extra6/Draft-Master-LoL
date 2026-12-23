/** Ajustes del overlay (se guardan en el equipo; el overlay y la app comparten origen). */
import { DEFAULT_RECOMMEND_MODE, normalizeRecommendMode, type RecommendMode } from './recommendMode';
export type OverlaySort = 'total' | 'lane' | 'comp';
export interface OverlaySettings {
  /** Cuántos picks recomendados mostrar. */
  picks: number;
  /** Cuántos bans recomendados mostrar. */
  bans: number;
  /** Cuánto pesa tu maestría / comodidad con el campeón (0 = no influye, 1 = normal, 2 = el doble). */
  masteryWeight: number;
  sort: OverlaySort;
  showScores: boolean;
  showReasons: boolean;
  /** Mostrar los bans ya hechos de ambos equipos. */
  showBanned: boolean;
  /** Oculta campeones sin maestría ni partidas recientes (si quedan al menos 3). */
  hideUnknown: boolean;
  /** Opacidad del fondo, 40–100. */
  opacity: number;
  /** Tamaño de la interfaz en %, 85–140. */
  scale: number;
  /** Vista compacta: solo iconos con el puntaje (para mirar de reojo). */
  compact: boolean;
  /** Secciones plegadas. */
  collapsePicks: boolean;
  collapseBans: boolean;
  /** Al cerrar el draft, envía automáticamente runas e ítems al cliente de LoL (solo app de escritorio). */
  autoImport: boolean;
  /** Avisa (solo con datos tuyos) cuando llevás 2 o más derrotas seguidas en la sesión. */
  streakAlert: boolean;
  /** Muestra la probabilidad de victoria como rango cuando la confianza es baja (apagado por defecto). */
  showWinProbRange: boolean;
  /** Cómo se ordenan los picks recomendados: motor (por defecto), híbrido motor+winrate de rol, o solo winrate de rol. */
  recommendMode: RecommendMode;
}

export const DEFAULT_OVERLAY_SETTINGS: OverlaySettings = {
  picks: 6, bans: 4, masteryWeight: 1, sort: 'total', showScores: true, showReasons: true, showBanned: true, hideUnknown: false, opacity: 85, scale: 100, compact: false, collapsePicks: false, collapseBans: false, autoImport: false, streakAlert: true, showWinProbRange: false, recommendMode: DEFAULT_RECOMMEND_MODE,
};

const KEY = 'dm_overlay_settings_v1';
const clamp = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

export function normalizeOverlaySettings(raw: unknown): OverlaySettings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_OVERLAY_SETTINGS;
  const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
  return {
    picks: Math.round(clamp(o.picks, 3, 20, d.picks)),
    bans: Math.round(clamp(o.bans, 3, 12, d.bans)),
    masteryWeight: clamp(o.masteryWeight, 0, 2, d.masteryWeight),
    sort: o.sort === 'lane' || o.sort === 'comp' ? o.sort : 'total',
    showScores: bool(o.showScores, d.showScores),
    showReasons: bool(o.showReasons, d.showReasons),
    showBanned: bool(o.showBanned, d.showBanned),
    hideUnknown: bool(o.hideUnknown, d.hideUnknown),
    opacity: Math.round(clamp(o.opacity, 40, 100, d.opacity)),
    scale: Math.round(clamp(o.scale, 85, 140, d.scale)),
    compact: bool(o.compact, d.compact),
    collapsePicks: bool(o.collapsePicks, d.collapsePicks),
    collapseBans: bool(o.collapseBans, d.collapseBans),
    autoImport: bool(o.autoImport, d.autoImport),
    streakAlert: bool(o.streakAlert, d.streakAlert),
    showWinProbRange: bool(o.showWinProbRange, d.showWinProbRange),
    recommendMode: normalizeRecommendMode(o.recommendMode),
  };
}

export function loadOverlaySettings(): OverlaySettings {
  try { return normalizeOverlaySettings(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return DEFAULT_OVERLAY_SETTINGS; }
}
export function saveOverlaySettings(s: OverlaySettings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sin almacenamiento */ }
}
