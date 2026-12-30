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

export type PlayerCount = 2 | 3 | 4;

export interface GameSettings {
  playerCount: PlayerCount;
  isTeams?: boolean;
  targetScore: number;
}

export interface LastGameSetup {
  settings: GameSettings;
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

export type GameSource = "scorecard" | "cpu";

export interface BaseGame {
  id: string;
  createdAt: number;
  players: Player[];
  settings: GameSettings;
  rounds: RoundEntry[];
  winnerId: string | null;
  source?: GameSource;
  cpuDifficulty?: CpuDifficulty;
}

export interface GameState extends BaseGame {
  savedAt?: number;
  isFinished: boolean;
}

export interface FinishedGame extends BaseGame {
  completedAt: number;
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

export type ScopaRole = "human" | "cpu";
export type CpuDifficulty = "casual" | "smart";

export interface ScopaCard {
  id: string;
  suit: Suits;
  value: CardValue;
  rank: number; // 1 (Ace) through 10 (King)
}

export interface ScopaMove {
  card: ScopaCard;
  captured: ScopaCard[]; // Empty array means discard onto the table
}

export interface ScopaLastPlay extends ScopaMove {
  player: ScopaRole;
  isScopa: boolean;
  sweptTableCards?: ScopaCard[];
  sweptBy?: ScopaRole | null;
}

export interface ScopaRoundState {
  roundNumber: number;
  dealer: ScopaRole;
  currentTurn: ScopaRole;
  stock: ScopaCard[];
  table: ScopaCard[];
  hands: Record<ScopaRole, ScopaCard[]>;
  captured: Record<ScopaRole, ScopaCard[]>;
  scope: Record<ScopaRole, number>;
  lastCapturer: ScopaRole | null;
  lastPlay: ScopaLastPlay | null;
  isRoundOver: boolean;
}

export interface ScopaRoundResult {
  roundEntry: Omit<RoundEntry, "cumulativeTotals">;
  primiera: Record<ScopaRole, { selection: CardSelections; score: number }>;
}

export interface CpuGameSetup {
  playerName: string;
  targetScore: number;
  difficulty: CpuDifficulty;
}

export interface ActiveCpuMatch extends GameState {
  source: "cpu";
  cpuDifficulty: CpuDifficulty;
  currentRound: ScopaRoundState;
  lastRoundResult?: ScopaRoundResult | null;
}
