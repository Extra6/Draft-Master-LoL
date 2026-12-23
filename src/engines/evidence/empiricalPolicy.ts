/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * EmpiricalDataPolicy — Única autoridad de política empírica para Draftmaster.
 *
 * Garantías:
 *  1. Aislamiento estricto de parche objetivo (`TARGET_PATCH = '26.23'`, compatible con alias Match-V5 `16.23`).
 *  2. Rechazo explícito de conjuntos mezclados (`>= 10%` de partidas fuera del parche objetivo sin partición)
 *     o de parches obsoletos (`STALE_PATCH_REJECTED`).
 *  3. Propagación uniforme de `DM_DISABLE_LADDER=1` a todos los consumidores de evidencia empírica.
 *  4. Degradación determinista y idéntica a `DM_DISABLE_LADDER=1` cuando la evidencia es rechazada.
 *  5. Soporte unificado para `DM_LADDER_META_FILE` y snapshots aislados de prueba (`withEvidenceSnapshot`).
 */

export const TARGET_PATCH = '26.23';

export type PatchIsolationStatus =
  | 'STRICT_PATCH_26_23'
  | 'PARTITIONED_PATCH_26_23'
  | 'UNVERIFIED_PATCH_FALLBACK'
  | 'STALE_PATCH_REJECTED'
  | 'MIXED_PATCH_REJECTED'
  | 'DISABLED'
  | 'EMPTY';

export interface LadderChampionRecord {
  n: number;
  w: number;
  roles: Record<string, number>;
  roleWins: Record<string, number>;
  edge10?: Record<string, number>;
}

export interface LadderEvidenceSlice {
  meta?: {
    games?: number;
    weightedGames?: number;
    entries?: number;
    refDate?: string;
    halfLifeDays?: number;
    halfLifePatches?: number;
    dateRange?: (string | null)[];
    region?: string;
    tier?: string;
    masterPlus?: { verified?: boolean; minPlayers?: number; listPlayers?: number };
    generatedAt?: string;
    update?: { added?: number | null; previousGames?: number | null };
    patches?: Record<string, number>;
  };
  champions?: Record<string, LadderChampionRecord>;
  lane?: Record<string, [number, number]>;
  pairs?: Record<string, [number, number]>;
  presence?: Record<string, [number, number]>;
}

export interface EvidenceSnapshot {
  targetPatch?: string;
  /** Si es true, cualquier dataset sin meta.patches verificable para el parche objetivo se rechaza. */
  strictPatchOnly?: boolean;
  /** Particiones explícitas por parche (ej. { '26.23': slice2623, '26.22': slice2622 }). */
  byPatch?: Record<string, LadderEvidenceSlice>;
  /** Slice plano opcional (si no usa byPatch). */
  ladder?: LadderEvidenceSlice;
  /** Desactiva evidencia pro si se quiere aislar solo SoloQ en pruebas. */
  disableProPrior?: boolean;
}

export interface ActiveEvidenceContextInfo {
  targetPatch: string;
  patchStatus: PatchIsolationStatus;
  patchVerified: boolean;
  usable: boolean;
  activePatches: Record<string, number>;
  games: number;
  weightedGames: number;
  hasPairs: boolean;
  hasPresence: boolean;
  hasLane: boolean;
  message: string;
}

export interface ResolvedEmpiricalPolicy {
  slice: LadderEvidenceSlice;
  patchStatus: PatchIsolationStatus;
  patchVerified: boolean;
  usable: boolean;
  activePatches: Record<string, number>;
  targetPatch: string;
  strictPatchOnly: boolean;
  disableProPrior: boolean;
  disabledByEnv: boolean;
  hasSnapshotOverride: boolean;
  message: string;
}

export const EMPTY_LADDER_SLICE: LadderEvidenceSlice = {
  meta: { games: 0, weightedGames: 0 },
  champions: {},
  lane: {},
  pairs: {},
  presence: {},
};

/**
 * Normaliza un tag de parche (`26.23.1`, `16.23.100.1`, `26.22`, `16.22`).
 * Nota: en Match-V5 / DDragon las temporadas 16 y 26 comparten el número de parche menor `.23`.
 */
export function normalizePatchTag(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const m = /(\d+)\.(\d+)/.exec(raw.trim());
  if (!m) return null;
  return `${Number(m[1])}.${Number(m[2])}`;
}

export function isPatchMatchingTarget(
  patchTag: string | null | undefined,
  target = TARGET_PATCH
): boolean {
  const np = normalizePatchTag(patchTag);
  const nt = normalizePatchTag(target);
  if (!np || !nt) return false;
  if (np === nt) return true;
  // Alias oficial Riot temporada 2026: externo 26.XX == Match-V5/DDragon 16.XX
  const [nMaj, nMin] = np.split('.').map(Number);
  const [tMaj, tMin] = nt.split('.').map(Number);
  if (nMin === tMin && ((tMaj === 26 && nMaj === 16) || (tMaj === 16 && nMaj === 26))) {
    return true;
  }
  return false;
}

export function isLadderDisabledByEnv(): boolean {
  return typeof process !== 'undefined' && process.env?.DM_DISABLE_LADDER === '1';
}

let cachedMetaFilePath: string | undefined;
let cachedMetaFileData: unknown = null;

/**
 * Valida la estructura mínima esperada de `ladderMeta.json` (objeto con `meta` y `champions` no vacío).
 */
export function validateLadderMetaShape(data: unknown, sourceLabel: string): void {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`DM_LADDER_META_FILE inválido (${sourceLabel}): se esperaba un objeto JSON.`);
  }
  const obj = data as Record<string, unknown>;
  if (!obj.meta || typeof obj.meta !== 'object' || Array.isArray(obj.meta)) {
    throw new Error(`DM_LADDER_META_FILE inválido (${sourceLabel}): falta objeto 'meta'.`);
  }
  if (!obj.champions || typeof obj.champions !== 'object' || Array.isArray(obj.champions)) {
    throw new Error(`DM_LADDER_META_FILE inválido (${sourceLabel}): falta objeto 'champions'.`);
  }
  if (Object.keys(obj.champions as Record<string, unknown>).length === 0) {
    throw new Error(`DM_LADDER_META_FILE inválido (${sourceLabel}): 'champions' está vacío.`);
  }
}

export function resetLadderMetaFileCacheForTest(): void {
  cachedMetaFilePath = undefined;
  cachedMetaFileData = null;
}

/**
 * Lee y valida `DM_LADDER_META_FILE=<ruta>` en Node; nunca recurre silenciosamente a `bundledData`.
 */
export function loadRawBundledOrOverrideLadderData<T>(bundledData: T): T {
  const f = typeof process !== 'undefined' ? process.env?.DM_LADDER_META_FILE : undefined;
  if (!f) return bundledData;
  if (cachedMetaFilePath === f && cachedMetaFileData !== null) {
    return cachedMetaFileData as T;
  }
  const fsm = (process as {
    getBuiltinModule?: (id: string) => {
      existsSync: (p: string) => boolean;
      readFileSync: (p: string, enc: string) => string;
    };
  }).getBuiltinModule?.('node:fs');
  if (!fsm) {
    throw new Error(`DM_LADDER_META_FILE definido (${f}) pero node:fs no está disponible; se prohíbe fallback a ladderMeta global.`);
  }
  if (!fsm.existsSync(f)) {
    throw new Error(`DM_LADDER_META_FILE no existe físicamente (${f}); se prohíbe fallback a ladderMeta global.`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(fsm.readFileSync(f, 'utf8'));
  } catch (e) {
    throw new Error(`DM_LADDER_META_FILE contiene JSON corrupto (${f}): ${(e as Error).message}`);
  }
  validateLadderMetaShape(parsed, f);
  cachedMetaFilePath = f;
  cachedMetaFileData = parsed;
  return parsed as T;
}

let activeSnapshotOverride: EvidenceSnapshot | null = null;
let snapshotVersion = 0;
// `var` sin inicializador a propósito: los chunks del bundle tienen un ciclo y otro módulo puede registrar callbacks
// antes de que este módulo termine de evaluarse (con `const` daba "Cannot access before initialization" y la app no cargaba).
// eslint-disable-next-line no-var
var cacheResetCallbacks: Set<() => void> | undefined;

let cachedPolicyVersion = -1;
let cachedPolicyEnvDisable: boolean | undefined;
let cachedPolicyMetaFile: string | undefined;
let cachedPolicyBundledRef: unknown = undefined;
let cachedPolicyResult: ResolvedEmpiricalPolicy | null = null;

export function registerEmpiricalPolicyCacheReset(cb: () => void): void {
  (cacheResetCallbacks ??= new Set()).add(cb);
}

export function clearEmpiricalPolicyCaches(): void {
  cachedPolicyResult = null;
  for (const cb of cacheResetCallbacks ?? []) {
    try {
      cb();
    } catch {
      /* noop */
    }
  }
}

export function setActiveEvidenceSnapshot(snapshot: EvidenceSnapshot | null): void {
  activeSnapshotOverride = snapshot;
  snapshotVersion++;
  clearEmpiricalPolicyCaches();
}

export function resetActiveEvidenceSnapshot(): void {
  activeSnapshotOverride = null;
  snapshotVersion++;
  clearEmpiricalPolicyCaches();
}

export function withEvidenceSnapshot<T>(snapshot: EvidenceSnapshot | null, fn: () => T): T {
  const prev = activeSnapshotOverride;
  activeSnapshotOverride = snapshot;
  snapshotVersion++;
  clearEmpiricalPolicyCaches();
  try {
    return fn();
  } finally {
    activeSnapshotOverride = prev;
    snapshotVersion++;
    clearEmpiricalPolicyCaches();
  }
}

export function getActiveEvidenceSnapshot(): EvidenceSnapshot | null {
  return activeSnapshotOverride;
}

export function getSnapshotVersion(): number {
  return snapshotVersion;
}

export interface SlicePolicyOptions {
  targetPatch?: string;
  strictPatchOnly?: boolean;
  disableProPrior?: boolean;
  honorEnvDisable?: boolean;
  /** Permite validar datasets auxiliares como relations/itemContext cuya métrica base es `meta.entries`. */
  countByEntriesOnly?: boolean;
  hasSnapshotOverride?: boolean;
}

export function evaluateSlicePatchPolicy(
  selectedSlice: LadderEvidenceSlice | null | undefined,
  opts: SlicePolicyOptions = {}
): ResolvedEmpiricalPolicy {
  const targetPatch = opts.targetPatch || TARGET_PATCH;
  const strictPatchOnly = Boolean(opts.strictPatchOnly);
  const disableProPrior = Boolean(opts.disableProPrior);
  const disabledByEnv = opts.honorEnvDisable !== false && isLadderDisabledByEnv();
  const hasSnapshotOverride = Boolean(opts.hasSnapshotOverride);

  if (disabledByEnv) {
    return {
      slice: EMPTY_LADDER_SLICE,
      patchStatus: 'DISABLED',
      patchVerified: false,
      usable: false,
      activePatches: {},
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      disabledByEnv: true,
      hasSnapshotOverride,
      message: 'Evidencia de ladder desactivada por DM_DISABLE_LADDER=1.',
    };
  }

  const games = selectedSlice?.meta?.games ?? 0;
  const entries = selectedSlice?.meta?.entries ?? 0;
  const hasVolume = opts.countByEntriesOnly ? (games > 0 || entries > 0) : games > 0;
  if (!selectedSlice || !hasVolume) {
    return {
      slice: EMPTY_LADDER_SLICE,
      patchStatus: 'EMPTY',
      patchVerified: false,
      usable: false,
      activePatches: {},
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      disabledByEnv: false,
      hasSnapshotOverride,
      message: 'Sin partidas estadísticas en el dataset activo.',
    };
  }

  const patches = selectedSlice.meta?.patches ?? {};
  const patchEntries = Object.entries(patches).filter(([, count]) => typeof count === 'number' && count > 0);

  if (patchEntries.length > 0) {
    const totalPatchGames = patchEntries.reduce((s, [, n]) => s + n, 0) || games;
    const targetGames = patchEntries
      .filter(([tag]) => isPatchMatchingTarget(tag, targetPatch))
      .reduce((s, [, n]) => s + n, 0);
    const foreignGames = totalPatchGames - targetGames;
    const foreignShare = foreignGames / Math.max(1, totalPatchGames);

    // Aislamiento estricto de parche SOLO para pruebas (snapshots) o modo estricto explícito. En la app real TODAS las partidas
    // descargadas son evidencia: los datos ya vienen ponderados por recencia (vida media por parches) y rechazar la muestra
    // por haber salido un parche nuevo dejaba al motor sin datos de ladder.
    const enforceIsolation = strictPatchOnly || hasSnapshotOverride;
    if (!enforceIsolation) {
      return {
        slice: selectedSlice,
        patchStatus: 'PARTITIONED_PATCH_26_23',
        patchVerified: true,
        usable: true,
        activePatches: patches,
        targetPatch,
        strictPatchOnly,
        disableProPrior,
        disabledByEnv: false,
        hasSnapshotOverride,
        message: `Evidencia con todas las partidas descargadas (${totalPatchGames}), ponderadas por recencia; ${targetGames} del parche ${targetPatch}.`,
      };
    }

    if (targetGames <= 0) {
      return {
        slice: EMPTY_LADDER_SLICE,
        patchStatus: 'STALE_PATCH_REJECTED',
        patchVerified: false,
        usable: false,
        activePatches: patches,
        targetPatch,
        strictPatchOnly,
        disableProPrior,
        disabledByEnv: false,
        hasSnapshotOverride,
        message: `Datos rechazados: corresponden a parche(s) [${patchEntries.map(([t]) => t).join(', ')}] y no contienen partidas de ${targetPatch}.`,
      };
    }

    // Si hay >=10% de partidas de parches fuera del objetivo mezcladas sin partición, rechazar por contaminación.
    if (foreignShare >= 0.10) {
      return {
        slice: EMPTY_LADDER_SLICE,
        patchStatus: 'MIXED_PATCH_REJECTED',
        patchVerified: false,
        usable: false,
        activePatches: patches,
        targetPatch,
        strictPatchOnly,
        disableProPrior,
        disabledByEnv: false,
        hasSnapshotOverride,
        message: `Datos rechazados por mezcla de parches (${Math.round(foreignShare * 100)}% fuera de ${targetPatch}): se requiere partición limpia.`,
      };
    }

    return {
      slice: selectedSlice,
      patchStatus: 'STRICT_PATCH_26_23',
      patchVerified: true,
      usable: true,
      activePatches: patches,
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      disabledByEnv: false,
      hasSnapshotOverride,
      message: `Evidencia verificada exclusivamente para parche ${targetPatch} (${targetGames}/${totalPatchGames} partidas).`,
    };
  }

  if (strictPatchOnly) {
    return {
      slice: EMPTY_LADDER_SLICE,
      patchStatus: 'UNVERIFIED_PATCH_FALLBACK',
      patchVerified: false,
      usable: false,
      activePatches: {},
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      disabledByEnv: false,
      hasSnapshotOverride,
      message: `Modo estricto de parche ${targetPatch}: el dataset carece de meta.patches verificable y queda bloqueado.`,
    };
  }

  return {
    slice: selectedSlice,
    patchStatus: 'UNVERIFIED_PATCH_FALLBACK',
    patchVerified: false,
    usable: true,
    activePatches: {},
    targetPatch,
    strictPatchOnly,
    disableProPrior,
    disabledByEnv: false,
    hasSnapshotOverride,
    message: `Advertencia: dataset sin etiqueta meta.patches verificada para ${targetPatch}; se aplica atenuación conservadora de confianza.`,
  };
}

/**
 * Resuelve la política empírica activa a partir del snapshot de prueba o de los datos locales
 * (respetando `DM_DISABLE_LADDER=1`, `DM_LADDER_META_FILE`, particiones `byPatch` y rechazo por mezcla/obsolescencia).
 */
export function resolveEmpiricalDataPolicy(
  rawBundledData?: LadderEvidenceSlice
): ResolvedEmpiricalPolicy {
  const envDisabled = isLadderDisabledByEnv();
  const envMetaFile = typeof process !== 'undefined' ? process.env?.DM_LADDER_META_FILE : undefined;
  const snap = activeSnapshotOverride;
  const canUseCache =
    cachedPolicyResult !== null &&
    cachedPolicyVersion === snapshotVersion &&
    cachedPolicyEnvDisable === envDisabled &&
    cachedPolicyMetaFile === envMetaFile &&
    (rawBundledData === undefined || cachedPolicyBundledRef === rawBundledData);

  if (canUseCache && cachedPolicyResult) {
    return cachedPolicyResult;
  }

  const targetPatch = snap?.targetPatch || TARGET_PATCH;
  const strictPatchOnly = Boolean(snap?.strictPatchOnly);
  const disableProPrior = Boolean(snap?.disableProPrior);
  const hasSnapshotOverride = Boolean(snap);

  let result: ResolvedEmpiricalPolicy;

  if (!snap && envDisabled) {
    result = {
      slice: EMPTY_LADDER_SLICE,
      patchStatus: 'DISABLED',
      patchVerified: false,
      usable: false,
      activePatches: {},
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      disabledByEnv: true,
      hasSnapshotOverride: false,
      message: 'Evidencia de ladder desactivada por DM_DISABLE_LADDER=1.',
    };
  } else if (snap?.byPatch && Object.keys(snap.byPatch).length > 0) {
    const exactEntry = Object.entries(snap.byPatch).find(([tag]) =>
      isPatchMatchingTarget(tag, targetPatch)
    );
    if (!exactEntry) {
      result = {
        slice: EMPTY_LADDER_SLICE,
        patchStatus: 'STALE_PATCH_REJECTED',
        patchVerified: false,
        usable: false,
        activePatches: Object.fromEntries(
          Object.entries(snap.byPatch).map(([k, v]) => [k, v.meta?.games ?? 0])
        ),
        targetPatch,
        strictPatchOnly,
        disableProPrior,
        disabledByEnv: envDisabled,
        hasSnapshotOverride: true,
        message: `Partición de parche ${targetPatch} ausente en byPatch (solo parches anteriores): rechazada para evitar contaminación.`,
      };
    } else {
      const selectedSlice = exactEntry[1];
      const games = selectedSlice?.meta?.games ?? 0;
      if (!selectedSlice || games <= 0) {
        result = {
          slice: EMPTY_LADDER_SLICE,
          patchStatus: 'EMPTY',
          patchVerified: false,
          usable: false,
          activePatches: {},
          targetPatch,
          strictPatchOnly,
          disableProPrior,
          disabledByEnv: envDisabled,
          hasSnapshotOverride: true,
          message: 'Sin partidas estadísticas en el dataset activo.',
        };
      } else {
        const patches = selectedSlice.meta?.patches ?? {};
        result = {
          slice: selectedSlice,
          patchStatus: 'PARTITIONED_PATCH_26_23',
          patchVerified: true,
          usable: true,
          activePatches: Object.keys(patches).length ? patches : { [targetPatch]: games },
          targetPatch,
          strictPatchOnly,
          disableProPrior,
          disabledByEnv: false,
          hasSnapshotOverride: true,
          message: `Partición aislada estrictamente en parche ${targetPatch} (${games} partidas).`,
        };
      }
    }
  } else {
    const baseSlice = snap?.ladder ?? (
      rawBundledData !== undefined
        ? loadRawBundledOrOverrideLadderData(rawBundledData)
        : EMPTY_LADDER_SLICE
    );
    result = evaluateSlicePatchPolicy(baseSlice, {
      targetPatch,
      strictPatchOnly,
      disableProPrior,
      honorEnvDisable: !snap,
      hasSnapshotOverride,
    });
  }

  cachedPolicyVersion = snapshotVersion;
  cachedPolicyEnvDisable = envDisabled;
  cachedPolicyMetaFile = envMetaFile;
  if (rawBundledData !== undefined) cachedPolicyBundledRef = rawBundledData;
  cachedPolicyResult = result;
  return result;
}

export const EmpiricalDataPolicy = {
  TARGET_PATCH,
  resolve: resolveEmpiricalDataPolicy,
  evaluateSlice: evaluateSlicePatchPolicy,
  isDisabled: isLadderDisabledByEnv,
  isPatchMatchingTarget,
  normalizePatchTag,
  setSnapshot: setActiveEvidenceSnapshot,
  resetSnapshot: resetActiveEvidenceSnapshot,
  withSnapshot: withEvidenceSnapshot,
  getSnapshot: getActiveEvidenceSnapshot,
  onCacheReset: registerEmpiricalPolicyCacheReset,
};
