/** Tipos del motor de valor de línea (extraídos de laneValueEngine.ts, sin cambios). */
import type { LaneRating } from './championLaneProfiles';
import type { ChampionCapabilities } from './championCapabilities';

export type Role = 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT';

export interface LaneParticipant {
  championId: string;
  role: Role;
}

export interface LaneMatchupInput {
  ally: LaneParticipant;
  opponent: LaneParticipant;
  // Bot lane 2v2 partner participants:
  allySupport?: LaneParticipant;
  opponentSupport?: LaneParticipant;
  allyAdc?: LaneParticipant;
  opponentAdc?: LaneParticipant;
}

export type LaneVerdict = 
  | 'FAVORABLE' 
  | 'SLIGHTLY_FAVORABLE' 
  | 'NEUTRAL' 
  | 'SLIGHTLY_UNFAVORABLE' 
  | 'UNFAVORABLE';

export type LaneVolatility = 'LOW' | 'MEDIUM' | 'HIGH';

export interface LaneValueAnalysis {
  laneValue: number; // 0 to 100, neutral is ~50
  laneVerdict: LaneVerdict;
  laneVolatility: LaneVolatility;
  keyFactors: string[];
  advantages: string[];
  disadvantages: string[];
  counterplay: string[];
  matchupExplanation: string;
}

export interface InteractionFactor {
  impact: number; // Positive favors Ally, negative favors Opponent (-15 to +15)
  category: string;
  advantage?: string;
  disadvantage?: string;
  counterplay?: string;
}

export interface DirectionalShift {
  shift: number;
  advantage?: string;
  disadvantage?: string;
  counterplay?: string;
}
