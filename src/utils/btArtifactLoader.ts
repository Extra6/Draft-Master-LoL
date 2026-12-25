/**
 * Carga el artefacto Bradley–Terry (src/data/btArtifact.json) si existe en el bundle.
 * Lo genera CI (refresh-ladder) desde la caché real de partidas; si no existe, no hay artefacto
 * y todo el código cae a las estadísticas encogidas del ladder. Solo lo usa el modo `evidence` (opt-in).
 */
import { setBtArtifact, type BtArtifact } from './btArtifact';

let loaded = false;

export function loadBtArtifactOnce(): void {
  if (loaded) return;
  loaded = true;
  try {
    // Vite reemplaza esto en build; en tsx/node no existe y se ignora.
    const mods = (import.meta as unknown as { glob: (p: string, o: { eager: true; import: 'default' }) => Record<string, unknown> })
      .glob('../data/btArtifact.json', { eager: true, import: 'default' });
    const first = Object.values(mods)[0] as BtArtifact | undefined;
    if (first && typeof first === 'object' && first.beta && first.meta) setBtArtifact(first);
  } catch {
    /* sin artefacto: comportamiento por defecto */
  }
}
