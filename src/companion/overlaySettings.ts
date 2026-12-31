/** Ajustes del overlay (se guardan en el equipo; el overlay y la app comparten origen). */
import { DEFAULT_RECOMMEND_MODE, type RecommendMode } from './recommendMode';
import type { RecommendView } from '../recommend/types';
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
  /** Arquitectura de recomendaciones: 'legacy' (por defecto) o 'v2' (vistas Competitiva/Personalizada, sin maestría en el orden). */
  recommendArchitecture: RecommendArchitecture;
  /** Vista activa cuando la arquitectura es 'v2'. */
  recommendView: RecommendView;
  /** Modo sombra: calcula v2 vs heredado y lo registra en diagnóstico sin cambiar lo visible. */
  shadowMode: boolean;
}
export type RecommendArchitecture = 'legacy' | 'v2';

export const DEFAULT_OVERLAY_SETTINGS: OverlaySettings = {
  picks: 6, bans: 4, masteryWeight: 1, sort: 'total', showScores: true, showReasons: true, showBanned: true, hideUnknown: false, opacity: 85, scale: 100, collapsePicks: false, collapseBans: false, autoImport: false, streakAlert: true, showWinProbRange: false, recommendMode: DEFAULT_RECOMMEND_MODE, recommendArchitecture: 'legacy', recommendView: 'competitive', shadowMode: false,
};

const KEY = 'dm_overlay_settings_v1';
const clamp = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

export function normalizeOverlaySettings(raw: unknown): OverlaySettings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_OVERLAY_SETTINGS;
  const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
  return {
    // Solo maestría y el plegado de secciones se persisten; el resto queda fijado a sus valores de fábrica.
    picks: d.picks,
    bans: d.bans,
    masteryWeight: clamp(o.masteryWeight, 0, 2, d.masteryWeight),
    sort: 'total', // modelo único: sin opciones de orden
    showScores: d.showScores,
    showReasons: d.showReasons,
    showBanned: d.showBanned,
    hideUnknown: false,
    opacity: d.opacity,
    scale: d.scale,
    collapsePicks: bool(o.collapsePicks, d.collapsePicks),
    collapseBans: bool(o.collapseBans, d.collapseBans),
    autoImport: d.autoImport,
    streakAlert: d.streakAlert,
    showWinProbRange: false,
    // Modelo único (el medido de mayor probabilidad de victoria que está en producción): no es configurable.
    recommendMode: DEFAULT_RECOMMEND_MODE,
    recommendArchitecture: o.recommendArchitecture === 'v2' ? 'v2' : 'legacy',
    recommendView: o.recommendView === 'personalized' ? 'personalized' : 'competitive',
    shadowMode: bool(o.shadowMode, d.shadowMode),
  };
}

export function loadOverlaySettings(): OverlaySettings {
  try { return normalizeOverlaySettings(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return DEFAULT_OVERLAY_SETTINGS; }
}
export function saveOverlaySettings(s: OverlaySettings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sin almacenamiento */ }
}
