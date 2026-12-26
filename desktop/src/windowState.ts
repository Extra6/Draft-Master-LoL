/** Lógica pura (sin Electron) del estado de la ventana del overlay, para poder probarla. */
export interface Bounds { x: number; y: number; width: number; height: number }
export interface WorkArea { x: number; y: number; width: number; height: number }

export const MIN_WIDTH = 340;
export const MIN_HEIGHT = 360;

/** Devuelve los bounds guardados solo si son válidos y la ventana sigue siendo alcanzable en algún monitor; si no, null. */
export function pickSavedBounds(saved: Partial<Bounds> | null | undefined, workAreas: WorkArea[]): Bounds | null {
  if (!saved) return null;
  const { x, y, width, height } = saved;
  if (![x, y, width, height].every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  const b = { x: x as number, y: y as number, width: width as number, height: height as number };
  if (b.width < MIN_WIDTH || b.height < MIN_HEIGHT) return null;
  const reachable = workAreas.some((d) => b.x + 80 < d.x + d.width && b.x + b.width - 80 > d.x && b.y >= d.y - 10 && b.y + 60 < d.y + d.height);
  return reachable ? b : null;
}

/** Un guardado de bounds solo corresponde cuando la ventana está en estado normal y no expandida. */
export function shouldPersistBounds(w: { destroyed: boolean; minimized: boolean; maximized: boolean; fullScreen: boolean; expanded: boolean }): boolean {
  return !w.destroyed && !w.minimized && !w.maximized && !w.fullScreen && !w.expanded;
}

/** Los avisos automáticos no restauran una ventana minimizada; una acción explícita (atajo, bandeja) sí. */
export function showAction(minimized: boolean, automatic: boolean): 'skip' | 'restore' | 'show' {
  if (!minimized) return 'show';
  return automatic ? 'skip' : 'restore';
}

/** Ajusta tamaño y posición de una ventana al área útil de su monitor (p. ej. tras cambiar el escalado DPI o desconectar un monitor). */
export function clampBoundsToWorkArea(bounds: Bounds, workAreas: WorkArea[], minWidth = MIN_WIDTH, minHeight = MIN_HEIGHT): Bounds {
  if (!workAreas.length) return bounds;
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const target =
    workAreas.find((d) => cx >= d.x && cx < d.x + d.width && cy >= d.y && cy < d.y + d.height) ??
    workAreas.find((d) => bounds.x + 80 < d.x + d.width && bounds.x + bounds.width - 80 > d.x && bounds.y >= d.y - 10 && bounds.y + 60 < d.y + d.height) ??
    workAreas[0];
  const width = Math.max(Math.min(minWidth, target.width), Math.min(bounds.width, target.width));
  const height = Math.max(Math.min(minHeight, target.height), Math.min(bounds.height, target.height));
  const maxX = target.x + Math.max(0, target.width - width);
  const maxY = target.y + Math.max(0, target.height - height);
  const x = Math.min(Math.max(bounds.x, target.x), maxX);
  const y = Math.min(Math.max(bounds.y, target.y), maxY);
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

