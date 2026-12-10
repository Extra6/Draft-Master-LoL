/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Etiqueta cualitativa de una ventaja de draft (0-100, neutro 50). Acompaña al número exacto para que no se lea como una
 * probabilidad de ganar: en las pruebas con partidas Diamante 4+ reales el valor aún no se distingue del azar (README).
 */
export type EdgeTone = "even" | "slight" | "clear" | "strong";

export type EdgeLabelKey = "edge.even" | "edge.slightAdv" | "edge.slightDis" | "edge.clearAdv" | "edge.clearDis" | "edge.strongAdv" | "edge.strongDis";

export interface EdgeLabel {
  /** Clave i18n de la etiqueta (se traduce en la interfaz). */
  labelKey: EdgeLabelKey;
  tone: EdgeTone;
  /** Lado favorecido por el valor: "ally" si > 50, "enemy" si < 50, null si parejo. */
  favors: "ally" | "enemy" | null;
}

export const EDGE_THRESHOLDS = { slight: 3, clear: 8, strong: 15 } as const;

export function edgeLabel(value: number | null | undefined): EdgeLabel | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const d = value - 50;
  const a = Math.abs(d);
  if (a < EDGE_THRESHOLDS.slight) return { labelKey: "edge.even", tone: "even", favors: null };
  const favors = d > 0 ? "ally" : "enemy";
  const tone: EdgeTone = a < EDGE_THRESHOLDS.clear ? "slight" : a < EDGE_THRESHOLDS.strong ? "clear" : "strong";
  const base = tone === "slight" ? "slight" : tone === "clear" ? "clear" : "strong";
  return { labelKey: `edge.${base}${d > 0 ? "Adv" : "Dis"}` as EdgeLabelKey, tone, favors };
}

const KEY = "dm_edge_labels";

/** Preferencia del usuario (por defecto activada): mostrar la etiqueta junto al número exacto. */
export function readEdgeLabelPreference(): boolean {
  try { return window.localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

export function writeEdgeLabelPreference(on: boolean): void {
  try { window.localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* almacenamiento no disponible */ }
}
