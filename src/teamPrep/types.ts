/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Modelos de dominio de Team Prep para Draftmaster.
 * Separan estrictamente:
 *  - Identidad y cuentas Riot / equipo
 *  - Champion pools personales / experiencia de jugador
 *  - Scouting rival e incertidumbre
 *  - Historial de partidas (incluyendo ingesta honesta de .rofl)
 *  - Preparación de series (incluyendo Fearless Draft)
 *  - Contratos listos para infraestructura futura (Google OAuth, Riot API, Oracle's Elixir externo)
 */

import { DraftSlot, Role, Side } from '../types';

export type TeamRole =
  | 'Owner'
  | 'Coach'
  | 'Assistant Coach'
  | 'Analyst'
  | 'Manager'
  | 'Player'
  | 'View Only';

export interface TeamPermissions {
  canManageTeamSettings: boolean;
  canManageMembersAndInvites: boolean;
  canEditRoster: boolean;
  canEditChampionPools: boolean;
  canEditDraftPrep: boolean;
  canManageMatches: boolean;
  canManageCalendar: boolean;
  canLaunchSandbox: boolean;
}

export type RiotRegion =
  | 'LA1'
  | 'LA2'
  | 'NA1'
  | 'EUW1'
  | 'EUN1'
  | 'KR'
  | 'BR1'
  | 'JP1'
  | 'OC1'
  | 'TR1'
  | 'RU'
  | 'PH2'
  | 'SG2'
  | 'TH2'
  | 'TW2'
  | 'VN2';

export type RiotLinkStatus = 'UNLINKED' | 'REGISTERED' | 'LINKED' | 'CLAIMED';

export type RiotSyncState = 'IDLE' | 'SYNCING' | 'UPDATED' | 'ERROR';

export interface RiotRankedEntry {
  queueType: string;
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
  hotStreak?: boolean;
}

export interface RiotAccountRef {
  gameName: string;
  tagLine: string;
  region: RiotRegion;
  status: RiotLinkStatus;
  puuid?: string | null;
  linkedAt?: string | null;
  syncNote?: string;
  /** La resolución pública de un Riot ID a PUUID nunca demuestra propiedad de la cuenta. */
  ownershipVerified?: boolean;
  verificationMethod?: 'RIOT_RSO' | 'PUBLIC_PUUID_LINK' | null;
  verifiedAt?: string | null;
  claimedByUserId?: string | null;
  summonerLevel?: number | null;
  profileIconId?: number | null;
  rankedSolo?: RiotRankedEntry | null;
  rankedFlex?: RiotRankedEntry | null;
  lastSyncedAt?: string | null;
  syncState?: RiotSyncState;
  syncError?: string | null;
  analyzedMatchesCount?: number | null;
  masteryHighlights?: RiotMasteryHighlight[];
  /** Registro acumulado de partidas reales descargadas (se completa en sincronizaciones sucesivas). */
  matchLog?: RiotMatchLogEntry[];
  /** IDs de remakes / colas no relevantes ya vistos (para no volver a descargarlos). */
  ignoredMatchIds?: string[];
  /** Maestría de por vida de todos los campeones (top 80 por puntos). */
  masteries?: RiotMasteryEntry[];
  totalMasteryCount?: number | null;
  masteryProfile?: MasteryProfile | null;
  /** Partidas conocidas por Riot que aún no se descargaron (cota inferior): sincronizar de nuevo para completarlas. */
  backlogRemaining?: number | null;
  moreHistoryPossible?: boolean;
}

export interface RiotResolveAccountResult {
  puuid: string;
  gameName: string;
  tagLine: string;
  region: RiotRegion;
  accountRouting: string;
  matchRouting: string;
  summonerLevel: number | null;
  profileIconId: number | null;
  rankedSolo: RiotRankedEntry | null;
  rankedFlex: RiotRankedEntry | null;
  resolvedAt: string;
  ownershipVerified: false;
}

/** Grupo de cola: SoloQ/DuoQ, Flex, partidas normales (Normal Draft/Blind/Quickplay) y Clash se contabilizan por separado. */
export type RiotQueueGroup = 'SOLO' | 'FLEX' | 'NORMAL' | 'CLASH';

/** Resumen compacto de una partida real descargada de Match-V5 (procedencia: Riot API). */
export interface RiotMatchLogEntry {
  matchId: string;
  endMs: number;
  queueGroup: RiotQueueGroup;
  championId: string;
  role: Role | null;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  durationSec: number;
}

/** Maestría de por vida (Champion-Mastery-V4): cubre TODOS los campeones jugados, a diferencia del historial reciente. */
import type { MasteryProfile } from './masteryProfile';

export interface RiotMasteryEntry {
  championId: string;
  masteryLevel: number;
  masteryPoints: number;
  lastPlayTime: string | null;
}

export interface RiotMasteryHighlight {
  championId: string;
  numericChampionId: number;
  masteryLevel: number;
  masteryPoints: number;
  lastPlayTime: string | null;
}

export interface RiotSyncPlayerResult {
  account: RiotResolveAccountResult;
  analyzedMatchesCount: number;
  remakesSkipped: number;
  nonSrSkipped: number;
  /** Partidas que no pudieron descargarse (error/404); no se contabilizan como analizadas. */
  matchesFailed?: number;
  totalMasteryCount: number;
  /** Maestría relevante (no todo campeón con puntos cuenta): ver teamPrep/masteryProfile.ts. */
  masteryProfile?: MasteryProfile;
  /** Partidas nuevas descargadas en esta sincronización (el cliente las acumula en `matchLog`). */
  newMatches: RiotMatchLogEntry[];
  /** IDs descartados (remakes / colas no relevantes) para no reintentarlos. */
  ignoredMatchIds: string[];
  /** Partidas descubiertas y todavía sin descargar por presupuesto de la sincronización. */
  backlogRemaining: number;
  /** Hay más historial por explorar más allá de lo descubierto (se revela al completar lo anterior). */
  moreHistoryPossible: boolean;
  masteries: RiotMasteryEntry[];
  masteryHighlights: RiotMasteryHighlight[];
  syncedAt: string;
}

export type PoolTier =
  | 'SIGNATURE'
  | 'COMFORT'
  | 'FLEX'
  | 'SITUATIONAL'
  | 'LEARNING';

export interface PlayerRiotStats {
  source: 'RIOT_API';
  syncedAt: string;
  lastPlayedAt?: string | null;
  games: number;
  wins: number;
  losses: number;
  kda?: string | null;
  masteryLevel?: number | null;
  masteryPoints?: number | null;
  recentTrend?: string | null;
  byRole: Partial<Record<Role, { games: number; wins: number }>>;
  /** Desglose por cola de las partidas contadas en `games`. */
  byQueue?: Partial<Record<RiotQueueGroup, { games: number; wins: number; losses: number }>>;
  /** IDs Match-V5 de las partidas contadas en `games` (procedencia; permite deduplicar contra registros locales). */
  matchIds?: string[];
}

/** Estadísticas de una fuente externa (op.gg, u.gg, etc.) pegadas por el usuario: no verificadas por Riot. */
export interface ExternalChampionStats {
  source: 'EXTERNAL_IMPORT';
  /** Etiqueta libre de la fuente indicada por el usuario (p. ej. "op.gg"). */
  label: string;
  importedAt: string;
  games: number;
  wins: number;
  losses: number;
  kda?: string | null;
}

export interface PlayerScrimStats {
  source: 'MATCH_HISTORY';
  games: number;
  wins: number;
  losses: number;
  byRole: Partial<Record<Role, { games: number; wins: number }>>;
}

export interface ChampionPoolEntry {
  id: string;
  championId: string;
  primaryRole: Role;
  plausibleRoles: Role[];
  tier: PoolTier;
  isFlex: boolean;
  notes?: string;
  updatedAt: string;
  /** Solo presente cuando exista sincronización real con Riot API. Nunca se inventa. */
  riotStats?: PlayerRiotStats | null;
  /** Datos importados de otra fuente (no verificados). Se combinan con Riot sin duplicar (máximo por campeón). */
  externalStats?: ExternalChampionStats | null;
}

export interface RosterPlayer {
  id: string;
  displayName: string;
  position: Role;
  /** Otras posiciones que el jugador puede cubrir (p. ej. un Support que flexea Jungla y Mid). El motor le considera esos roles. */
  flexPositions?: Role[];
  isStarter: boolean;
  riotAccount: RiotAccountRef | null;
  claimedByMemberId?: string | null;
  pool: ChampionPoolEntry[];
  notes?: string;
}

export interface StaffMember {
  id: string;
  displayName: string;
  role: Exclude<TeamRole, 'Player' | 'View Only'>;
  handleOrEmail?: string;
  notes?: string;
}

export interface TeamMember {
  id: string;
  displayName: string;
  role: TeamRole;
  authProvider: 'LOCAL_WORKSPACE' | 'GOOGLE_OAUTH_PENDING';
  claimedPlayerId?: string | null;
  joinedAt: string;
}

export interface TeamInvitation {
  id: string;
  targetHandleOrEmail: string;
  assignedRole: TeamRole;
  targetPlayerId?: string | null;
  status: 'LOCAL_DRAFT' | 'AWAITING_BACKEND_DELIVERY' | 'CLAIMED';
  deliveryChannel: 'UNCONFIGURED_LOCAL_ONLY';
  claimCode: string;
  createdAt: string;
}

export interface TeamProfile {
  id: string;
  name: string;
  tag: string;
  sideType: 'OWN' | 'RIVAL';
  region: RiotRegion;
  ownerMemberId?: string | null;
  /** Si el equipo es compartido entre cuentas: id en el servidor, última revisión sincronizada y mi rol allí. */
  sharedTeamId?: string;
  sharedRevision?: number;
  sharedRole?: TeamRole;
  /** Equipo compartido: qué ficha del roster juega cada miembro (id de usuario → id de jugador). Se sincroniza. */
  memberClaims?: Record<string, string>;
  members: TeamMember[];
  invitations: TeamInvitation[];
  roster: RosterPlayer[];
  staff: StaffMember[];
  notes: string;
  updatedAt: string;
}

export type SeriesDraftMode = 'STANDARD' | 'FEARLESS';

export interface SeriesGamePrep {
  id: string;
  gameNumber: number;
  ourSide: Side;
  plannedBansBlue: string[];
  plannedBansRed: string[];
  targetEnemyChampions: string[];
  keyMatchupNotes: string;
  sandboxSnapshot?: {
    bluePicks: DraftSlot[];
    redPicks: DraftSlot[];
    blueBans: string[];
    redBans: string[];
  } | null;
  linkedMatchId?: string | null;
}

export interface SeriesPrep {
  id: string;
  title: string;
  ownTeamId: string;
  rivalTeamId: string;
  bestOf: 1 | 3 | 5;
  mode: SeriesDraftMode;
  scheduledDate?: string;
  scoutingSummary: string;
  games: SeriesGamePrep[];
  updatedAt: string;
}

export type MatchTag = 'Scrim' | 'Official' | 'Untagged';

export type MatchSource =
  | 'SANDBOX_DRAFT'
  | 'MANUAL_IMPORT'
  | 'COMPATIBLE_JSON'
  | 'ROFL_METADATA_ONLY';

/** Distinción estricta entre borrador de planificación, partida disputada y replay sin parsear. */
export type MatchRecordKind = 'SAVED_DRAFT' | 'PLAYED_MATCH' | 'IMPORTED_REPLAY';

export type MatchVerificationStatus =
  | 'VERIFIED_STATS'
  | 'PARTIAL_DATA'
  | 'DRAFT_ONLY'
  | 'UNPARSED_REPLAY';

export interface MatchParticipant {
  side: Side;
  role: Role;
  playerName: string;
  championId: string;
  kills?: number | null;
  deaths?: number | null;
  assists?: number | null;
}

export interface RoflFileMetadata {
  fileName: string;
  fileSizeBytes: number;
  lastModified: string;
  hasRiotHeaderMagic: boolean;
  parserStatus: 'UNSUPPORTED_BINARY_PARSER';
  notice: string;
}

export interface MatchRecord {
  id: string;
  date: string;
  tag: MatchTag;
  source: MatchSource;
  recordKind: MatchRecordKind;
  verificationStatus: MatchVerificationStatus;
  result: 'WIN' | 'LOSS' | 'UNKNOWN';
  blueTeamName: string;
  redTeamName: string;
  ownSide?: Side | null;
  durationSec?: number | null;
  participants: MatchParticipant[];
  blueBans: string[];
  redBans: string[];
  seriesId?: string | null;
  gameNumber?: number | null;
  sandboxSessionId?: string | null;
  /** ID Match-V5 de Riot si el registro local corresponde a una partida ya visible por Riot API (clave exacta de deduplicación). */
  riotMatchId?: string | null;
  draftSignature?: string | null;
  updatedAt?: string;
  notes?: string;
  roflMeta?: RoflFileMetadata | null;
}

export type CalendarEventType = 'Scrim' | 'Practice' | 'Official';

export interface CalendarEvent {
  id: string;
  title: string;
  type: CalendarEventType;
  date: string;
  time?: string;
  opponentTeamId?: string | null;
  seriesPrepId?: string | null;
  notes?: string;
}

export interface RiotSyncPlayerParams {
  gameName?: string;
  tagLine?: string;
  puuid?: string;
  region: RiotRegion;
  maxNewMatches?: number;
  knownMatchIds?: string[];
  expectedPuuid?: string;
  forceRefresh?: boolean;
}

export interface TeamPrepWorkspaceState {
  version: 1;
  activeOwnTeamId: string | null;
  activeRivalTeamId: string | null;
  activeSeriesId: string | null;
  activeGameNumber: number;
  teams: TeamProfile[];
  series: SeriesPrep[];
  matches: MatchRecord[];
  calendar: CalendarEvent[];
}

export type AuthProviderKind = 'password' | 'google' | 'riot_rso';

export interface AuthProviderLink {
  provider: AuthProviderKind;
  providerSubject: string;
  providerEmail?: string | null;
  providerDisplay?: string | null;
  linkedAt: string;
}

export interface ClaimedRiotAccount {
  puuid: string;
  gameName: string;
  tagLine: string;
  region: RiotRegion;
  ownershipVerified: boolean;
  verificationMethod: 'RIOT_RSO' | 'ICON_CHALLENGE' | 'MANUAL_LINK_UNVERIFIED';
  verifiedAt?: string | null;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl?: string | null;
  preferredRole?: Role | null;
  hasPassword: boolean;
  providers: AuthProviderLink[];
  claimedRiotAccounts: ClaimedRiotAccount[];
  settings: {
    preferredRoles: Role[];
    comfortChampions: string[];
    autoBanChampions: string[];
  };
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationCapabilities {
  googleOAuthConfigured: boolean;
  riotApiConfigured: boolean;
  riotRsoConfigured: boolean;
  databaseConfigured: boolean;
  databaseMode: 'POSTGRESQL' | 'LOCAL_SQLITE' | 'UNCONFIGURED';
  emailDeliveryConfigured: boolean;
  roflBinaryParserConfigured: boolean;
  workspaceStorageMode: 'CLOUD_POSTGRES' | 'LOCAL_SERVER_SQLITE' | 'LOCAL_BROWSER_STORAGE';
}

export type AppSection =
  | 'SANDBOX'
  | 'PROFILE'
  | 'MATCHUPS'
  | 'DATA'
  | 'DRAFT_PREP'
  | 'TEAM'
  | 'ROSTER'
  | 'CHAMPION_POOLS'
  | 'MATCH_HISTORY'
  | 'STATS'
  | 'CALENDAR';

/* ──────────────── Inteligencia contextual para Sandbox / Decision Engine ──────────────── */

export type PlayerExperienceBand =
  | 'FREQUENT'
  | 'OCCASIONAL'
  | 'INSUFFICIENT'
  | 'NO_DATA';

export type PoolEvidenceQuality =
  | 'VERIFIED_HIGH'
  | 'VERIFIED_LOW_SAMPLE'
  | 'MASTERY_ONLY_CAVEAT'
  | 'MANUAL_DECLARED'
  | 'LOCAL_MATCH_ONLY'
  | 'NONE';

export interface PlayerChampionProfile {
  championId: string;
  role: Role;
  playerName: string | null;
  experienceBand: PlayerExperienceBand;
  evidenceQuality: PoolEvidenceQuality;
  gamesCount: number;
  wins: number;
  losses: number;
  winRatePct: number | null;
  smallSampleWinRate: boolean;
  relativePoolShare: number; // 0..1
  recencyFactor: number; // 0.4..1.0
  daysSinceLastPlayed: number | null;
  masteryOnlyWarning: boolean;
  isPrimaryRole: boolean;
  isFlex: boolean;
  manualTier: PoolTier | null;
  /** Ajuste estrictamente acotado sobre la valoración del candidato (nunca reemplaza viabilidad estructural). */
  prepDelta: number;
  /** Maestría de por vida (Champion-Mastery-V4) del jugador con este campeón; fuente distinta de las partidas. */
  masteryPoints?: number | null;
  masteryLevel?: number | null;
  masteryDays?: number | null;
  /**
   * Bono de maestría acotado (≤ 0.75), SEPARADO de prepDelta. Solo el motor decide aplicarlo (opción activa y la
   * opción es estructuralmente viable); nunca convierte una mala jugada en recomendable.
   */
  masteryDelta?: number;
  reason: string;
}

export interface RivalScoutingSignal {
  championId: string;
  role: Role;
  rivalPlayerName: string | null;
  experienceBand: PlayerExperienceBand;
  evidenceQuality: PoolEvidenceQuality;
  /** Peso acotado [0..2.2] para modular el softmax del modelo rival (nunca certeza 100%). */
  weightDelta: number;
  /** Prioridad de denegación/ban si el rival aún tiene ese rol abierto. */
  banThreatDelta: number;
  lineupCertainty: number; // 0..1
  isFlexCandidate: boolean;
  reason: string;
}

export interface FearlessRoleSqueeze {
  role: Role;
  playerName: string | null;
  remainingProvenCount: number;
  remainingProvenIds: string[];
  lockedProvenIds: string[];
  severity: 'CRITICAL' | 'TIGHT';
  note: string;
}

export interface SandboxDecisionContext {
  ownSide: Side;
  ownTeamName: string | null;
  rivalTeamName: string | null;
  seriesTitle: string | null;
  gameNumber: number | null;
  mode: SeriesDraftMode | null;
  fearlessLockedIds: string[];
  /** Si es true, la maestría de por vida puede sumar un bono acotado a picks viables (opción del usuario). */
  masteryAware?: boolean;
  hasOwnData: boolean;
  hasRivalData: boolean;
  ownPlayersKnownCount: number;
  rivalPlayersKnownCount: number;
  /** 0 = alineación y pools rivales completos; 1 = sin datos o muy incompletos. */
  rivalLineupUncertainty: number;
  rivalUncertaintyNotes: string[];
  ownRoleProfiles: Record<Role, Record<string, PlayerChampionProfile>>;
  ownTopChampionsByRole: Record<Role, PlayerChampionProfile[]>;
  rivalScoutingByRole: Record<Role, Record<string, RivalScoutingSignal>>;
  rivalTopCandidatesByRole: Record<Role, RivalScoutingSignal[]>;
  ownSqueezedRoles?: FearlessRoleSqueeze[];
  rivalSqueezedRoles?: FearlessRoleSqueeze[];
  signature: string;
}
