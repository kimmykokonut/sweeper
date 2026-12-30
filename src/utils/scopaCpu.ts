import type {
  CpuDifficulty,
  ScopaCard,
  ScopaMove,
  ScopaRoundState,
} from "../types";
import { primieraValues } from "./primieraCalculator";
import { getAllLegalMoves, getBestPrimieraSelection } from "./scopaEngine";

function isSettebello(card: ScopaCard): boolean {
  return card.suit === "coins" && card.value === "seven";
}

/**
 * Counts how many copies of `targetRank` (out of 4 total in a 40-card deck)
 * could still be held by the opponent or remain in the stock, using ONLY
 * publicly visible cards + CPU's own remaining hand (no peeking at hidden cards).
 */
function countUnseenCardsOfRank(
  targetRank: number,
  visibleCards: readonly ScopaCard[],
): number {
  let seen = 0;
  for (const card of visibleCards) {
    if (card.rank === targetRank) {
      seen += 1;
    }
  }
  return Math.max(0, 4 - seen);
}

/**
 * Scores a single legal CPU move using Scopa strategy heuristics:
 * - Securing Scope (excluding the final card of the round)
 * - Capturing Settebello, Denari, high Primiera upgrades, and total cards
 * - Avoiding leaving a table sum <= 10 that gifts the opponent a Scopa
 * - Avoiding discarding Settebello, Coins, or strong Primiera cards
 */
export function evaluateCpuMove(
  state: ScopaRoundState,
  move: ScopaMove,
): number {
  const remainingCpuHand = state.hands.cpu.filter((c) => c.id !== move.card.id);
  const isFinalCardOfRound =
    state.stock.length === 0 &&
    remainingCpuHand.length === 0 &&
    state.hands.human.length === 0;

  const capturedIds = new Set(move.captured.map((c) => c.id));
  const nextTable =
    move.captured.length > 0
      ? state.table.filter((c) => !capturedIds.has(c.id))
      : [...state.table, move.card];

  const nextTableSum = nextTable.reduce((sum, c) => sum + c.rank, 0);

  // All cards visible to CPU after playing this move (fair card counting only)
  const visibleAfterMove: ScopaCard[] = [
    ...state.captured.human,
    ...state.captured.cpu,
    ...nextTable,
    ...remainingCpuHand,
    move.card,
    ...move.captured,
  ];

  // Penalty if leaving a non-empty table summing <= 10 when opponent can still play
  let scopaRiskPenalty = 0;
  if (!isFinalCardOfRound && nextTable.length > 0 && nextTableSum <= 10) {
    const unseenSweepers = countUnseenCardsOfRank(
      nextTableSum,
      visibleAfterMove,
    );
    if (unseenSweepers > 0) {
      // Risk scales with how many cards of the needed rank are still unseen
      scopaRiskPenalty = 18 + unseenSweepers * 5;
    }
  }

  // Case 1: Capture move
  if (move.captured.length > 0) {
    let score = 10; // Base preference for capturing over discarding

    const gainedCards = [move.card, ...move.captured];
    const currentBestPrimiera = getBestPrimieraSelection(state.captured.cpu);
    const simulatedBest = { ...currentBestPrimiera };

    // Scopa bonus (guaranteed 1 match point)
    if (nextTable.length === 0 && !isFinalCardOfRound) {
      score += 100;
    }

    // Carte: each captured card moves CPU closer to >20 cards
    score += gainedCards.length * 4;

    for (const card of gainedCards) {
      // Settebello (guaranteed 1 match point)
      if (isSettebello(card)) {
        score += 55;
      }

      // Denari (10 coins total; >5 wins a point)
      if (card.suit === "coins") {
        score += 13;
      }

      // Primiera improvement in this suit
      const prevBestVal = simulatedBest[card.suit];
      const prevPts = prevBestVal ? primieraValues[prevBestVal] : 0;
      const newPts = primieraValues[card.value];
      if (newPts > prevPts) {
        // Extra weight for 7s, 6s, and Aces since they strongly decide Primiera
        score += (newPts - prevPts) * 0.9;
        simulatedBest[card.suit] = card.value;
      } else if (card.value === "seven") {
        // Denying the opponent a 7 is still valuable even if CPU already holds one
        score += 8;
      } else if (card.value === "six") {
        score += 4;
      }
    }

    return score - scopaRiskPenalty;
  }

  // Case 2: Discard move
  let score = 0;

  if (isSettebello(move.card)) {
    score -= 70;
  }

  if (move.card.suit === "coins") {
    score -= 14;
  }

  // Prefer keeping strong Primiera cards (7, 6, Ace) out of the opponent's reach
  const primieraPts = primieraValues[move.card.value];
  if (primieraPts >= 21) {
    score -= 16; // 7
  } else if (primieraPts >= 18) {
    score -= 10; // 6
  } else if (primieraPts >= 16) {
    score -= 6; // Ace
  } else {
    // Slightly prefer shedding low-Primiera face cards (10 pts) when safe
    score += (15 - primieraPts) * 0.5;
  }

  // Extra caution against gifting a Scopa on a discard
  return score - scopaRiskPenalty * 1.25;
}

/**
 * Selects a legal move for the CPU based on the chosen difficulty level.
 * - "casual": Prefers capturing when possible, choosing randomly among captures
 *   (or randomly among discards if no capture exists).
 * - "smart": Evaluates every legal move with Scopa heuristics (Scope, Settebello,
 *   Denari, Primiera upgrades, and defensive anti-Scopa discards).
 */
export function chooseCpuMove(
  state: ScopaRoundState,
  difficulty: CpuDifficulty = "smart",
  rng: () => number = Math.random,
): ScopaMove {
  const legalMoves = getAllLegalMoves(state.hands.cpu, state.table);
  if (legalMoves.length === 0) {
    throw new Error("CPU has no legal moves to play.");
  }

  if (legalMoves.length === 1) {
    return legalMoves[0];
  }

  if (difficulty === "casual") {
    const captureMoves = legalMoves.filter((m) => m.captured.length > 0);
    const pool = captureMoves.length > 0 ? captureMoves : legalMoves;
    const pickIndex = Math.floor(rng() * pool.length);
    return pool[pickIndex];
  }

  // "smart" difficulty: score all legal moves and break ties randomly
  let bestScore = -Infinity;
  let bestMoves: ScopaMove[] = [];

  for (const move of legalMoves) {
    const score = evaluateCpuMove(state, move);
    if (score > bestScore + 1e-6) {
      bestScore = score;
      bestMoves = [move];
    } else if (Math.abs(score - bestScore) <= 1e-6) {
      bestMoves.push(move);
    }
  }

  const pickIndex = Math.floor(rng() * bestMoves.length);
  return bestMoves[pickIndex];
}
