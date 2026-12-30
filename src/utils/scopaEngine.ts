import type {
  CardSelections,
  CardValue,
  Player,
  RoundEntry,
  ScopaCard,
  ScopaMove,
  ScopaRole,
  ScopaRoundResult,
  ScopaRoundState,
  Suits,
} from "../types";
import { CARD_VALUES, SUITS, getCardRank } from "./cardData";
import {
  calculatePrimieraScore,
  determinePrimieraWinner,
  primieraValues,
} from "./primieraCalculator";
import {
  calculateRoundTotals,
  determineWinnerFromCounts,
} from "./scorecardLogic";

export function getOpponentRole(role: ScopaRole): ScopaRole {
  return role === "human" ? "cpu" : "human";
}

export function createCard(suit: Suits, value: CardValue): ScopaCard {
  return {
    id: `${suit}-${value}`,
    suit,
    value,
    rank: getCardRank(value),
  };
}

/**
 * Creates a standard 40-card Italian Scopa deck.
 */
export function createDeck(): ScopaCard[] {
  const deck: ScopaCard[] = [];
  for (const suit of SUITS) {
    for (const value of CARD_VALUES) {
      deck.push(createCard(suit, value));
    }
  }
  return deck;
}

/**
 * Returns a new Fisher-Yates shuffled copy of the deck.
 */
export function shuffleDeck(
  cards: readonly ScopaCard[],
  rng: () => number = Math.random,
): ScopaCard[] {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Deals a new 2-player standard Scopa round (3 cards each, 4 face-up on table).
 * Non-dealer plays first.
 * When shuffling a fresh deck, automatically re-deals if 3 or 4 Kings land on
 * the initial table (standard Italian Scopa misdeal rule).
 */
export function dealInitialRound(options?: {
  roundNumber?: number;
  dealer?: ScopaRole;
  deck?: readonly ScopaCard[];
  rng?: () => number;
}): ScopaRoundState {
  const roundNumber = options?.roundNumber ?? 1;
  const dealer = options?.dealer ?? "cpu";
  const firstPlayer = getOpponentRole(dealer);
  const rng = options?.rng ?? Math.random;

  let workingDeck: ScopaCard[];

  if (options?.deck) {
    workingDeck = [...options.deck];
  } else {
    const baseDeck = createDeck();
    let attempts = 0;
    do {
      workingDeck = shuffleDeck(baseDeck, rng);
      attempts += 1;
      const initialTableKings = workingDeck
        .slice(6, 10)
        .filter((card) => card.value === "king").length;
      if (initialTableKings < 3) {
        break;
      }
    } while (attempts < 100);
  }

  const firstHand = workingDeck.slice(0, 3);
  const dealerHand = workingDeck.slice(3, 6);
  const table = workingDeck.slice(6, 10);
  const stock = workingDeck.slice(10);

  const hands: Record<ScopaRole, ScopaCard[]> =
    firstPlayer === "human"
      ? { human: firstHand, cpu: dealerHand }
      : { human: dealerHand, cpu: firstHand };

  return {
    roundNumber,
    dealer,
    currentTurn: firstPlayer,
    stock,
    table,
    hands,
    captured: { human: [], cpu: [] },
    scope: { human: 0, cpu: 0 },
    lastCapturer: null,
    lastPlay: null,
    isRoundOver: false,
  };
}

/**
 * Computes all legal capture combinations for playing `playedCard` against `table`.
 * Enforces standard Italian Scopa rules:
 * 1. If one or more single cards on the table match `playedCard.rank`, ONLY single-card
 *    captures are legal (multi-card sums are forbidden).
 * 2. Otherwise, any subset of 2+ table cards whose ranks sum to `playedCard.rank` is legal.
 * 3. Returns an empty array if no capture is possible (player must discard).
 */
export function getLegalCaptures(
  playedCard: ScopaCard,
  table: readonly ScopaCard[],
): ScopaCard[][] {
  const target = playedCard.rank;

  // Rule 1: Mandatory single-card exact match
  const exactMatches = table.filter((card) => card.rank === target);
  if (exactMatches.length > 0) {
    return exactMatches.map((card) => [card]);
  }

  // Rule 2: Subset sums of 2 or more cards
  const results: ScopaCard[][] = [];
  const current: ScopaCard[] = [];

  function search(startIndex: number, remaining: number): void {
    if (remaining === 0) {
      if (current.length >= 2) {
        results.push([...current]);
      }
      return;
    }

    for (let i = startIndex; i < table.length; i++) {
      const card = table[i];
      if (card.rank > remaining) continue;
      current.push(card);
      search(i + 1, remaining - card.rank);
      current.pop();
    }
  }

  search(0, target);

  // Sort deterministically: fewer cards first, preserving table order
  results.sort((a, b) => a.length - b.length);
  return results;
}

/**
 * Returns all legal moves for a single card in hand.
 * If captures exist, returns one move per capture option; otherwise returns a single discard move.
 */
export function getLegalMovesForCard(
  playedCard: ScopaCard,
  table: readonly ScopaCard[],
): ScopaMove[] {
  const captures = getLegalCaptures(playedCard, table);
  if (captures.length === 0) {
    return [{ card: playedCard, captured: [] }];
  }
  return captures.map((captured) => ({ card: playedCard, captured }));
}

/**
 * Returns all legal moves across an entire hand.
 */
export function getAllLegalMoves(
  hand: readonly ScopaCard[],
  table: readonly ScopaCard[],
): ScopaMove[] {
  const moves: ScopaMove[] = [];
  for (const card of hand) {
    moves.push(...getLegalMovesForCard(card, table));
  }
  return moves;
}

function sameCardSet(a: readonly ScopaCard[], b: readonly ScopaCard[]): boolean {
  if (a.length !== b.length) return false;
  const idsA = new Set(a.map((c) => c.id));
  return b.every((c) => idsA.has(c.id));
}

/**
 * Applies a player's move to the current round state and returns the next state.
 * Handles captures, Scopa detection (excluding the final card of the round),
 * re-dealing 3 cards to each player when both hands empty, and sweeping remaining
 * table cards to the last capturer when the round ends.
 */
export function applyMove(
  state: ScopaRoundState,
  move: ScopaMove,
): ScopaRoundState {
  if (state.isRoundOver) {
    throw new Error("Cannot apply a move after the round has ended.");
  }

  const activePlayer = state.currentTurn;
  const otherPlayer = getOpponentRole(activePlayer);
  const activeHand = state.hands[activePlayer];

  const cardInHand = activeHand.find((c) => c.id === move.card.id);
  if (!cardInHand) {
    throw new Error(`Card ${move.card.id} is not in ${activePlayer}'s hand.`);
  }

  const legalMoves = getLegalMovesForCard(cardInHand, state.table);
  const matchingLegalMove = legalMoves.find((legal) =>
    sameCardSet(legal.captured, move.captured),
  );
  if (!matchingLegalMove) {
    throw new Error(
      `Illegal move for card ${cardInHand.id} with capture [${move.captured.map((c) => c.id).join(", ")}].`,
    );
  }

  const nextActiveHand = activeHand.filter((c) => c.id !== cardInHand.id);
  const nextOtherHand = [...state.hands[otherPlayer]];

  const nextHands: Record<ScopaRole, ScopaCard[]> =
    activePlayer === "human"
      ? { human: nextActiveHand, cpu: nextOtherHand }
      : { human: nextOtherHand, cpu: nextActiveHand };

  const nextCaptured: Record<ScopaRole, ScopaCard[]> = {
    human: [...state.captured.human],
    cpu: [...state.captured.cpu],
  };

  const nextScope: Record<ScopaRole, number> = {
    human: state.scope.human,
    cpu: state.scope.cpu,
  };

  let nextTable: ScopaCard[];
  let nextLastCapturer = state.lastCapturer;
  let isScopa = false;

  const isFinalCardOfRound =
    state.stock.length === 0 &&
    nextHands.human.length === 0 &&
    nextHands.cpu.length === 0;

  if (matchingLegalMove.captured.length > 0) {
    const capturedIds = new Set(matchingLegalMove.captured.map((c) => c.id));
    nextTable = state.table.filter((c) => !capturedIds.has(c.id));
    nextCaptured[activePlayer] = [
      ...nextCaptured[activePlayer],
      cardInHand,
      ...matchingLegalMove.captured,
    ];
    nextLastCapturer = activePlayer;

    // Standard Scopa rule: clearing the table on the very last card of the round is NOT a Scopa
    if (nextTable.length === 0 && !isFinalCardOfRound) {
      nextScope[activePlayer] += 1;
      isScopa = true;
    }
  } else {
    nextTable = [...state.table, cardInHand];
  }

  let nextStock = [...state.stock];
  let isRoundOver = false;
  let sweptTableCards: ScopaCard[] | undefined;
  let sweptBy: ScopaRole | null | undefined;

  // Check if both hands are empty -> either re-deal or finish the round
  if (nextHands.human.length === 0 && nextHands.cpu.length === 0) {
    if (nextStock.length > 0) {
      const nonDealer = getOpponentRole(state.dealer);
      const dealCount = Math.min(3, Math.floor(nextStock.length / 2));
      const nonDealerCards = nextStock.slice(0, dealCount);
      const dealerCards = nextStock.slice(dealCount, dealCount * 2);
      nextStock = nextStock.slice(dealCount * 2);

      nextHands[nonDealer] = nonDealerCards;
      nextHands[state.dealer] = dealerCards;
    } else {
      isRoundOver = true;
      if (nextTable.length > 0 && nextLastCapturer) {
        sweptTableCards = [...nextTable];
        sweptBy = nextLastCapturer;
        nextCaptured[nextLastCapturer] = [
          ...nextCaptured[nextLastCapturer],
          ...nextTable,
        ];
        nextTable = [];
      }
    }
  }

  return {
    ...state,
    currentTurn: isRoundOver ? activePlayer : otherPlayer,
    stock: nextStock,
    table: nextTable,
    hands: nextHands,
    captured: nextCaptured,
    scope: nextScope,
    lastCapturer: nextLastCapturer,
    lastPlay: {
      player: activePlayer,
      card: cardInHand,
      captured: [...matchingLegalMove.captured],
      isScopa,
      sweptTableCards,
      sweptBy,
    },
    isRoundOver,
  };
}

/**
 * Selects the single highest-Primiera-value card in each suit from a player's captured pile.
 */
export function getBestPrimieraSelection(
  capturedCards: readonly ScopaCard[],
): CardSelections {
  const selection: CardSelections = {
    coins: null,
    cups: null,
    swords: null,
    clubs: null,
  };

  for (const card of capturedCards) {
    const currentBest = selection[card.suit];
    if (
      !currentBest ||
      primieraValues[card.value] > primieraValues[currentBest]
    ) {
      selection[card.suit] = card.value;
    }
  }

  return selection;
}

/**
 * Scores a completed Scopa round using standard Italian Scopa rules
 * (Carte, Denari, Settebello, Primiera, Scope), reusing the existing
 * scorecard and Primiera calculators to produce a `RoundEntry`-compatible
 * payload plus per-player Primiera hand details.
 */
export function scoreRound(
  state: Pick<ScopaRoundState, "roundNumber" | "captured" | "scope">,
  players: { human: Player; cpu: Player },
): ScopaRoundResult {
  const humanCards = state.captured.human;
  const cpuCards = state.captured.cpu;

  const humanCardCount = humanCards.length;
  const cpuCardCount = cpuCards.length;
  const humanCoinCount = humanCards.filter((c) => c.suit === "coins").length;
  const cpuCoinCount = cpuCards.filter((c) => c.suit === "coins").length;

  const humanHasSettebello = humanCards.some(
    (c) => c.suit === "coins" && c.value === "seven",
  );
  const cpuHasSettebello = cpuCards.some(
    (c) => c.suit === "coins" && c.value === "seven",
  );
  const settebelloWinnerId: string | null = humanHasSettebello
    ? players.human.id
    : cpuHasSettebello
      ? players.cpu.id
      : null;

  const humanPrimieraSelection = getBestPrimieraSelection(humanCards);
  const cpuPrimieraSelection = getBestPrimieraSelection(cpuCards);
  const humanPrimieraScore = calculatePrimieraScore(humanPrimieraSelection);
  const cpuPrimieraScore = calculatePrimieraScore(cpuPrimieraSelection);

  const carteWinnerId = determineWinnerFromCounts({
    [players.human.id]: humanCardCount,
    [players.cpu.id]: cpuCardCount,
  });
  const denariWinnerId = determineWinnerFromCounts({
    [players.human.id]: humanCoinCount,
    [players.cpu.id]: cpuCoinCount,
  });
  const primieraWinnerIndex = determinePrimieraWinner([
    humanPrimieraScore,
    cpuPrimieraScore,
  ]);
  const primieraWinnerId =
    primieraWinnerIndex === 1
      ? players.human.id
      : primieraWinnerIndex === 2
        ? players.cpu.id
        : null;

  const rawRound: Omit<RoundEntry, "roundTotals" | "cumulativeTotals"> = {
    roundNumber: state.roundNumber,
    scope: {
      [players.human.id]: state.scope.human,
      [players.cpu.id]: state.scope.cpu,
    },
    carteWinnerId,
    denariWinnerId,
    settebelloWinnerId,
    primieraWinnerId,
    rawCounts: {
      [players.human.id]: {
        cards: humanCardCount,
        coins: humanCoinCount,
      },
      [players.cpu.id]: {
        cards: cpuCardCount,
        coins: cpuCoinCount,
      },
    },
  };

  const roundTotals = calculateRoundTotals(rawRound, [
    players.human,
    players.cpu,
  ]);

  return {
    roundEntry: {
      ...rawRound,
      roundTotals,
    },
    primiera: {
      human: { selection: humanPrimieraSelection, score: humanPrimieraScore },
      cpu: { selection: cpuPrimieraSelection, score: cpuPrimieraScore },
    },
  };
}
