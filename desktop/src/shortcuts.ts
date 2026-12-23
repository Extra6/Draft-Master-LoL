/** Lógica pura del registro de atajos globales (sin Electron): testeable con un registro simulado. */

export type ShortcutId = 'toggle' | 'clickThrough';

export interface WantedShortcut {
  id: ShortcutId;
  accelerator: string;
  handler: () => void;
}

export interface ShortcutRegistry {
  register: (accelerator: string, callback: () => void) => boolean;
  unregister?: (accelerator: string) => void;
  unregisterAll: () => void;
}

export interface ShortcutFailure {
  id: ShortcutId;
  accelerator: string;
  reason: 'in_use' | 'error';
}

export interface ShortcutRegistrationResult {
  ok: { id: ShortcutId; accelerator: string }[];
  failed: ShortcutFailure[];
}

/** Conjunto fijo de combinaciones alternativas seguras para cada atajo global. */
export const SHORTCUT_ALTERNATIVES: Record<ShortcutId, readonly string[]> = {
  toggle: [
    'CommandOrControl+Shift+O',
    'CommandOrControl+Alt+O',
    'CommandOrControl+Shift+F9',
    'Alt+Shift+O',
  ],
  clickThrough: [
    'CommandOrControl+Shift+C',
    'CommandOrControl+Alt+C',
    'CommandOrControl+Shift+F10',
    'Alt+Shift+C',
  ],
};

export const DEFAULT_SHORTCUTS: Record<ShortcutId, string> = {
  toggle: SHORTCUT_ALTERNATIVES.toggle[0],
  clickThrough: SHORTCUT_ALTERNATIVES.clickThrough[0],
};

export function isAllowedShortcut(id: ShortcutId, accelerator: unknown): accelerator is string {
  return typeof accelerator === 'string' && SHORTCUT_ALTERNATIVES[id].includes(accelerator);
}

export function normalizeShortcuts(raw: unknown): Record<ShortcutId, string> {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const toggle = isAllowedShortcut('toggle', o.toggle) ? o.toggle : DEFAULT_SHORTCUTS.toggle;
  const clickThrough = isAllowedShortcut('clickThrough', o.clickThrough) ? o.clickThrough : DEFAULT_SHORTCUTS.clickThrough;
  return { toggle, clickThrough };
}

/** Convierte el acelerador de Electron a una etiqueta corta legible para el usuario. */
export function formatShortcutLabel(accelerator: string): string {
  return accelerator.replace(/CommandOrControl/g, 'Ctrl').replace(/Shift/g, 'Shift');
}

/**
 * Registra los atajos pedidos sin lanzar excepciones y devuelve cuáles quedaron activos y cuáles fallaron.
 * Se puede volver a llamar al cambiar una combinación: el llamador decide si desregistra antes.
 */
export function registerShortcuts(
  registry: ShortcutRegistry,
  wanted: readonly WantedShortcut[],
): ShortcutRegistrationResult {
  const ok: { id: ShortcutId; accelerator: string }[] = [];
  const failed: ShortcutFailure[] = [];
  for (const w of wanted) {
    try {
      const registered = registry.register(w.accelerator, w.handler);
      if (registered) ok.push({ id: w.id, accelerator: w.accelerator });
      else failed.push({ id: w.id, accelerator: w.accelerator, reason: 'in_use' });
    } catch {
      failed.push({ id: w.id, accelerator: w.accelerator, reason: 'error' });
    }
  }
  return { ok, failed };
}

/** Libera todos los atajos al cerrar la app sin propagar errores. */
export function unregisterAllShortcuts(registry: Pick<ShortcutRegistry, 'unregisterAll'>): void {
  try {
    registry.unregisterAll();
  } catch {
    /* cierre defensivo */
  }
}
