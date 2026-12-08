/**
 * Contrato de datos del DETALLE de partida (estilo OP.GG/Blitz): scoreboard completo, build por
 * minuto, orden de habilidades, runas, series por minuto y eventos. Se construye en el servidor
 * (Match-V5 + timeline) en `matchDetail.ts` y viaja dentro de `PostGameMatchInput.detail`.
 * Todo es opcional: las fuentes LCU no lo traen y la UI cae a la vista resumida.
 */

export interface MatchDetailPerks {
  primaryStyle: number;
  subStyle: number;
  /** 4 runas del árbol principal (la primera es la clave) + 2 del secundario, ids Data Dragon. */
  selections: number[];
  /** Fragmentos [ofensivo, flex, defensivo] (ids de statPerks). */
  shards: number[];
}

export interface MatchDetailPlayer {
  participantId: number;
  teamId: 100 | 200;
  /** Id Draftmaster del campeón (null si no mapea). */
  championId: string | null;
  /** Nombre Riot del campeón (clave Data Dragon para el icono). */
  championName: string;
  role: string | null;
  summonerName: string;
  tagLine?: string;
  puuid?: string;
  win: boolean;
  level: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  csPerMin: number;
  goldEarned: number;
  damageToChampions: number;
  damagePhysical: number;
  damageMagic: number;
  damageTrue: number;
  damageTaken: number;
  healing: number;
  visionScore: number;
  wardsPlaced: number;
  wardsKilled: number;
  controlWards: number;
  /** 0..1 */
  killParticipation: number;
  soloKills: number;
  doubleKills: number;
  tripleKills: number;
  quadraKills: number;
  pentaKills: number;
  /** Daño a objetivos (torres, épicos) y torres derribadas con participación. */
  damageToObjectives?: number;
  turretTakedowns?: number;
  /** 7 ids de ítem (slot 6 = trinket); 0 = vacío. */
  items: number[];
  /** Ids de hechizos de invocador. */
  spells: [number, number];
  perks: MatchDetailPerks | null;
  /** Puntos de habilidad por nivel: skillOrder[nivelDeCampeon-1] = 1(Q)|2(W)|3(E)|4(R). Solo si hay timeline. */
  skillOrder: number[];
}

/** Compra neta de un ítem (ya descontados los deshacer). */
export interface MatchDetailPurchase {
  participantId: number;
  timestampMs: number;
  itemId: number;
  /** true si es venta/consumo en lugar de compra. */
  sold?: boolean;
}

/** Serie por minuto de un jugador. Índice = minuto (0..n). */
export interface MatchDetailSeries {
  participantId: number;
  gold: number[];
  xp: number[];
  cs: number[];
  level: number[];
}

export interface MatchDetailKill {
  timestampMs: number;
  killerId: number;
  victimId: number;
  assistingIds: number[];
  x?: number;
  y?: number;
  /** Oro de recompensa/racha si la API lo da. */
  bounty?: number;
}

export interface MatchDetailWard {
  timestampMs: number;
  participantId: number;
  kind: 'PLACED' | 'KILLED';
  wardType?: string;
}

export interface MatchDetail {
  version: 1;
  players: MatchDetailPlayer[];
  purchases: MatchDetailPurchase[];
  series: MatchDetailSeries[];
  kills: MatchDetailKill[];
  wards: MatchDetailWard[];
  /** Versión de parche del juego ("16.23.x") si la API la da. */
  gameVersion?: string;
}
