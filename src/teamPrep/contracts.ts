/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Contratos explícitos de datos para separar las fuentes de evidencia de Draftmaster:
 *  1. ProCompetitiveEvidenceSource (Oracle's Elixir / meta competitiva profesional — solo lectura, capa externa)
 *  2. IndividualPlayerStatsSource (pools personales, Riot API de jugador e historial de scrims/partidas locales)
 *  3. SandboxTeamIntelligenceBundle (contexto consumido por el Decision Engine sin mezclar las capas anteriores)
 */

import { Role } from '../types';
import {
  PlayerChampionProfile,
  RivalScoutingSignal,
  SandboxDecisionContext,
} from './types';

export interface ProCompetitiveChampionSample {
  championId: string;
  role: Role;
  patch?: string;
  league?: string;
  games: number;
  picks: number;
  bans: number;
  presencePct: number | null;
  winRatePct: number | null;
}

/**
 * Contrato reservado para la capa externa de Oracle's Elixir.
 * NUNCA debe mezclarse ni sobrescribir pools individuales de jugadores.
 */
export interface ProCompetitiveEvidenceSource {
  readonly kind: 'PRO_COMPETITIVE_ORACLE_ELIXIR';
  readonly neverMixWithPersonalPools: true;
  readonly patchWindow: string | null;
  readonly importedAt: string | null;
  readonly sampleMatchesCount: number;
  readonly recordsByChampion: Record<string, ProCompetitiveChampionSample[]>;
}

/**
 * Fuente estricta de experiencia individual de jugadores y scouting local.
 */
export interface IndividualPlayerStatsSource {
  readonly kind: 'INDIVIDUAL_PLAYER';
  readonly neverMixWithProMeta: true;
  readonly provenance: 'RIOT_API' | 'LOCAL_MATCH_HISTORY' | 'MANUAL_POOL' | 'MIXED';
  readonly ownProfiles: Record<Role, Record<string, PlayerChampionProfile>>;
  readonly rivalSignals: Record<Role, Record<string, RivalScoutingSignal>>;
}

export interface SandboxTeamIntelligenceBundle {
  readonly individualSource: IndividualPlayerStatsSource;
  readonly proEvidenceSource: ProCompetitiveEvidenceSource | null;
  readonly decisionContext: SandboxDecisionContext;
  readonly separationGuarantees: {
    structuralEngineUntouched: true;
    proStatsKeptSeparateFromPlayerPools: true;
    savedDraftsExcludedFromPlayedStats: true;
  };
}

export function createSandboxIntelligenceBundle(
  decisionContext: SandboxDecisionContext,
  proEvidenceSource: ProCompetitiveEvidenceSource | null = null
): SandboxTeamIntelligenceBundle {
  return {
    individualSource: {
      kind: 'INDIVIDUAL_PLAYER',
      neverMixWithProMeta: true,
      provenance: 'MIXED',
      ownProfiles: decisionContext.ownRoleProfiles,
      rivalSignals: decisionContext.rivalScoutingByRole,
    },
    proEvidenceSource,
    decisionContext,
    separationGuarantees: {
      structuralEngineUntouched: true,
      proStatsKeptSeparateFromPlayerPools: true,
      savedDraftsExcludedFromPlayedStats: true,
    },
  };
}
