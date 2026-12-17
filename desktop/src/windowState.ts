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
