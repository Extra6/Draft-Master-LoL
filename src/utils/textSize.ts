/** Tamaño de texto de la app (accesibilidad): "normal" sube el mínimo legible; "large" agranda todo el texto chico. */
export type TextSize = 'normal' | 'large';
const KEY = 'dm_text_size_v1';

export function loadTextSize(): TextSize {
  try { return localStorage.getItem(KEY) === 'large' ? 'large' : 'normal'; } catch { return 'normal'; }
}

export function applyTextSize(size: TextSize): void {
  if (typeof document === 'undefined') return;
  if (size === 'large') document.documentElement.setAttribute('data-text-size', 'large');
  else document.documentElement.removeAttribute('data-text-size');
}

export function saveTextSize(size: TextSize): void {
  try { localStorage.setItem(KEY, size); } catch { /* sin almacenamiento */ }
  applyTextSize(size);
}
