export type Suits = "coins" | "cups" | "swords" | "clubs";
export type DeckStyle =
  | "napoletane"
  | "piacentine"
  | "siciliane"
  | "bergamasche"
  | "sarde"
  | "romagnole"
  | "bresciane";

export type CardValue =
  | "seven"
  | "six"
  | "ace"
  | "five"
  | "four"
  | "three"
  | "two"
  | "jack"
  | "horse"
  | "king";

export interface CardSelections {
  coins: CardValue | null;
  cups: CardValue | null;
  swords: CardValue | null;
  clubs: CardValue | null;
}

export interface Player {
  id: string;
  name: string;
}

export interface GameSettings {
  playerCount: number;
  isTeams?: boolean;
  targetScore: number;
}

export interface LastGameSetup {
  playerCount: 2 | 3 | 4;
  isTeams: boolean;
  targetScore: number;
  playerNames: string[];
}

export interface RoundRawCounts {
  cards?: number;
  coins?: number;
}

export interface RoundEntry {
  roundNumber: number;
  scope: Record<string, number>; // playerId -> count of scope (sweeps)
  carteWinnerId: string | null; // playerId or null (tie)
  denariWinnerId: string | null; // playerId or null (tie)
  settebelloWinnerId: string | null; // playerId or null
  primieraWinnerId: string | null; // playerId or null (tie)
  roundTotals: Record<string, number>; // points earned in this round per player
  cumulativeTotals: Record<string, number>; // cumulative points up to this round
  rawCounts?: Record<string, RoundRawCounts>;
}

export interface GameState {
  id: string;
  createdAt: number;
  savedAt?: number;
  players: Player[];
  settings: GameSettings;
  rounds: RoundEntry[];
  isFinished: boolean;
  winnerId: string | null;
}

export interface FinishedGame {
  id: string;
  createdAt: number;
  completedAt: number;
  players: Player[];
  settings: GameSettings;
  rounds: RoundEntry[];
  winnerId: string | null;
  finalScores: Record<string, number>;
  totalScope: Record<string, number>;
}

export interface MatchupSummary {
  key: string;
  playerNames: string[];
  totalGames: number;
  wins: Record<string, number>;
  ties: number;
  totalScope: Record<string, number>;
  totalPoints: Record<string, number>;
  categoryWins: {
    carte: Record<string, number>;
    denari: Record<string, number>;
    settebello: Record<string, number>;
    primiera: Record<string, number>;
  };
  games: FinishedGame[];
}

export interface HistoryBackupPayload {
  version: number;
  app: "sweeper";
  exportedAt: number;
  gameCount: number;
  games: FinishedGame[];
}

export interface HistoryValidationResult {
  isValid: boolean;
  games: FinishedGame[];
  error?: string;
}
