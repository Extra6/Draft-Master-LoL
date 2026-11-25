/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Ingesta honesta de archivos .rofl de League of Legends.
 * Inspecciona metadatos reales del archivo (nombre, tamaño, fecha, cabecera binaria RIOT)
 * sin inventar campeones, picks, bans, KDA ni resultados cuando el parser binario
 * completo aún no está configurado.
 */

import { MatchRecord, RoflFileMetadata } from './types';

export interface RoflInspectionResult {
  accepted: boolean;
  error?: string;
  metadata?: RoflFileMetadata;
}

export async function inspectRoflFile(file: File): Promise<RoflInspectionResult> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.rofl')) {
    return {
      accepted: false,
      error: 'El archivo seleccionado no tiene extensión .rofl.',
    };
  }
  if (file.size === 0) {
    return {
      accepted: false,
      error: 'El archivo .rofl está vacío (0 bytes).',
    };
  }

  let hasRiotHeaderMagic = false;
  try {
    const headerSlice = await file.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(headerSlice);
    const ascii = String.fromCharCode(...bytes.slice(0, 4));
    hasRiotHeaderMagic = ascii === 'RIOT';
  } catch {
    hasRiotHeaderMagic = false;
  }

  const notice = hasRiotHeaderMagic
    ? 'Cabecera RIOT detectada. El parser binario de payloads .rofl aún no está habilitado: no se extrajeron picks, bans ni KDA automáticamente.'
    : 'Archivo .rofl registrado solo por metadatos. El parser binario de replays aún no está habilitado y no se simularán datos de partida.';

  return {
    accepted: true,
    metadata: {
      fileName: file.name,
      fileSizeBytes: file.size,
      lastModified: new Date(file.lastModified || Date.now()).toISOString(),
      hasRiotHeaderMagic,
      parserStatus: 'UNSUPPORTED_BINARY_PARSER',
      notice,
    },
  };
}

export function createMatchRecordFromRoflMetadata(
  meta: RoflFileMetadata,
  opts?: { blueTeamName?: string; redTeamName?: string; tag?: MatchRecord['tag'] }
): MatchRecord {
  return {
    id: `match_rofl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    date: meta.lastModified.slice(0, 10),
    tag: opts?.tag || 'Untagged',
    source: 'ROFL_METADATA_ONLY',
    recordKind: 'IMPORTED_REPLAY',
    verificationStatus: 'UNPARSED_REPLAY',
    result: 'UNKNOWN',
    blueTeamName: opts?.blueTeamName?.trim() || 'Equipo Azul (sin parsear)',
    redTeamName: opts?.redTeamName?.trim() || 'Equipo Rojo (sin parsear)',
    ownSide: null,
    durationSec: null,
    participants: [],
    blueBans: [],
    redBans: [],
    notes: meta.notice,
    roflMeta: meta,
  };
}
