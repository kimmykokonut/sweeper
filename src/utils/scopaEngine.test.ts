import { describe, it, expect } from "vitest";
import { getCardRank } from "./cardData";
import {
  applyMove,
  createCard,
  createDeck,
  dealInitialRound,
  getAllLegalMoves,
  getBestPrimieraSelection,
  getLegalCaptures,
  getLegalMovesForCard,
  scoreRound,
  shuffleDeck,
} from "./scopaEngine";
import { recalculateGame } from "./scorecardLogic";
import type { Player, ScopaRoundState } from "../types";

describe("scopaEngine", () => {
  const players: { human: Player; cpu: Player } = {
    human: { id: "human", name: "You" },
    cpu: { id: "cpu", name: "Computer" },
  };

  describe("createDeck & shuffleDeck", () => {
    it("should create a standard 40-card Italian deck with unique IDs and ranks 1-10", () => {
      const deck = createDeck();
      expect(deck).toHaveLength(40);

      const uniqueIds = new Set(deck.map((c) => c.id));
      expect(uniqueIds.size).toBe(40);

      expect(deck.filter((c) => c.suit === "coins")).toHaveLength(10);
      expect(deck.filter((c) => c.suit === "cups")).toHaveLength(10);
      expect(deck.filter((c) => c.suit === "swords")).toHaveLength(10);
      expect(deck.filter((c) => c.suit === "clubs")).toHaveLength(10);

      expect(getCardRank("ace")).toBe(1);
      expect(getCardRank("jack")).toBe(8);
      expect(getCardRank("horse")).toBe(9);
      expect(getCardRank("king")).toBe(10);
    });

    it("should shuffle without mutating the original deck and preserve all 40 cards", () => {
      const original = createDeck();
      let seed = 0.37;
      const fakeRng = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };

      const shuffled = shuffleDeck(original, fakeRng);
      expect(shuffled).toHaveLength(40);
      expect(new Set(shuffled.map((c) => c.id)).size).toBe(40);
      expect(shuffled.map((c) => c.id)).not.toEqual(original.map((c) => c.id));
      // Original untouched
      expect(original[0]).toEqual(createCard("coins", "ace"));
    });
  });

  describe("dealInitialRound", () => {
    it("should deal 3 cards to each player, 4 to table, and 30 in stock", () => {
      const round = dealInitialRound({ roundNumber: 1, dealer: "cpu" });
      expect(round.hands.human).toHaveLength(3);
      expect(round.hands.cpu).toHaveLength(3);
      expect(round.table).toHaveLength(4);
      expect(round.stock).toHaveLength(30);
      expect(round.currentTurn).toBe("human"); // Non-dealer goes first
      expect(round.isRoundOver).toBe(false);

      const allIds = new Set([
        ...round.hands.human,
        ...round.hands.cpu,
        ...round.table,
        ...round.stock,
      ].map((c) => c.id));
      expect(allIds.size).toBe(40);
    });

    it("should set cpu to play first when human is dealer", () => {
      const round = dealInitialRound({ roundNumber: 2, dealer: "human" });
      expect(round.dealer).toBe("human");
      expect(round.currentTurn).toBe("cpu");
    });

    it("should avoid dealing 3 or 4 Kings onto the initial table when shuffling", () => {
      // Run multiple deals to ensure the misdeal check holds
      for (let i = 0; i < 30; i++) {
        const round = dealInitialRound({ roundNumber: 1, dealer: "cpu" });
        const kingsOnTable = round.table.filter((c) => c.value === "king").length;
        expect(kingsOnTable).toBeLessThan(3);
      }
    });
  });

  describe("getLegalCaptures & getLegalMovesForCard", () => {
    it("should enforce mandatory single-card match over multi-card sums", () => {
      const played = createCard("coins", "seven");
      const table = [
        createCard("swords", "seven"),
        createCard("cups", "three"),
        createCard("clubs", "four"),
      ];

      const captures = getLegalCaptures(played, table);
      expect(captures).toEqual([[createCard("swords", "seven")]]);
    });

    it("should return all matching single cards when multiple exist on table", () => {
      const played = createCard("coins", "seven");
      const table = [
        createCard("swords", "seven"),
        createCard("cups", "seven"),
        createCard("clubs", "three"),
        createCard("clubs", "four"),
      ];

      const captures = getLegalCaptures(played, table);
      expect(captures).toEqual([
        [createCard("swords", "seven")],
        [createCard("cups", "seven")],
      ]);
    });

    it("should return all valid multi-card subset sums when no single card matches", () => {
      const played = createCard("coins", "seven");
      const table = [
        createCard("cups", "three"),
        createCard("clubs", "four"),
        createCard("swords", "five"),
        createCard("coins", "two"),
        createCard("cups", "ace"),
      ];

      const captures = getLegalCaptures(played, table);
      const comboIds = captures.map((combo) => combo.map((c) => c.id));

      // 3+4, 5+2, and 4+2+1 all sum to 7
      expect(comboIds).toContainEqual(["cups-three", "clubs-four"]);
      expect(comboIds).toContainEqual(["swords-five", "coins-two"]);
      expect(comboIds).toContainEqual(["clubs-four", "coins-two", "cups-ace"]);
      expect(comboIds).toHaveLength(3);
    });

    it("should handle 4-card sum captures for face cards (e.g. King = 10)", () => {
      const played = createCard("coins", "king"); // 10
      const table = [
        createCard("cups", "ace"), // 1
        createCard("clubs", "two"), // 2
        createCard("swords", "three"), // 3
        createCard("coins", "four"), // 4
      ];

      const captures = getLegalCaptures(played, table);
      expect(captures).toHaveLength(1);
      expect(captures[0].map((c) => c.id)).toEqual([
        "cups-ace",
        "clubs-two",
        "swords-three",
        "coins-four",
      ]);
    });

    it("should return a single discard move when no capture is possible", () => {
      const played = createCard("coins", "two");
      const table = [
        createCard("cups", "five"),
        createCard("swords", "king"),
      ];

      expect(getLegalCaptures(played, table)).toEqual([]);
      expect(getLegalMovesForCard(played, table)).toEqual([
        { card: played, captured: [] },
      ]);
    });

    it("should enumerate all legal moves across a hand", () => {
      const hand = [
        createCard("coins", "seven"),
        createCard("cups", "two"),
      ];
      const table = [
        createCard("swords", "three"),
        createCard("clubs", "four"),
        createCard("coins", "five"),
      ];

      const moves = getAllLegalMoves(hand, table);
      // 7 takes 3+4 (1 move); 2 discards (1 move)
      expect(moves).toHaveLength(2);
      expect(moves[0].captured).toHaveLength(2);
      expect(moves[1].captured).toHaveLength(0);
    });
  });

  describe("applyMove", () => {
    it("should discard a card onto the table and advance the turn", () => {
      const state: ScopaRoundState = {
        roundNumber: 1,
        dealer: "cpu",
        currentTurn: "human",
        stock: [createCard("clubs", "king")],
        table: [createCard("swords", "five")],
        hands: {
          human: [createCard("coins", "two"), createCard("cups", "three")],
          cpu: [createCard("clubs", "four"), createCard("swords", "six")],
        },
        captured: { human: [], cpu: [] },
        scope: { human: 0, cpu: 0 },
        lastCapturer: null,
        lastPlay: null,
        isRoundOver: false,
      };

      const next = applyMove(state, {
        card: createCard("coins", "two"),
        captured: [],
      });

      expect(next.hands.human).toHaveLength(1);
      expect(next.table).toHaveLength(2);
      expect(next.table[1].id).toBe("coins-two");
      expect(next.currentTurn).toBe("cpu");
      expect(next.lastCapturer).toBeNull();
      expect(next.lastPlay?.isScopa).toBe(false);
    });

    it("should award a Scopa when clearing the table mid-round", () => {
      const state: ScopaRoundState = {
        roundNumber: 1,
        dealer: "cpu",
        currentTurn: "human",
        stock: [],
        table: [createCard("cups", "three"), createCard("clubs", "four")],
        hands: {
          human: [createCard("coins", "seven")],
          cpu: [createCard("swords", "king")], // CPU still has a card -> NOT final card of round
        },
        captured: { human: [], cpu: [] },
        scope: { human: 0, cpu: 0 },
        lastCapturer: null,
        lastPlay: null,
        isRoundOver: false,
      };

      const next = applyMove(state, {
        card: createCard("coins", "seven"),
        captured: [createCard("cups", "three"), createCard("clubs", "four")],
      });

      expect(next.table).toEqual([]);
      expect(next.captured.human).toHaveLength(3);
      expect(next.scope.human).toBe(1);
      expect(next.lastCapturer).toBe("human");
      expect(next.lastPlay?.isScopa).toBe(true);
      expect(next.isRoundOver).toBe(false);
    });

    it("should NOT award a Scopa when clearing the table on the very last card of the round", () => {
      const state: ScopaRoundState = {
        roundNumber: 1,
        dealer: "cpu",
        currentTurn: "cpu",
        stock: [],
        table: [createCard("cups", "five")],
        hands: {
          human: [],
          cpu: [createCard("coins", "five")],
        },
        captured: { human: [], cpu: [] },
        scope: { human: 0, cpu: 0 },
        lastCapturer: "human",
        lastPlay: null,
        isRoundOver: false,
      };

      const next = applyMove(state, {
        card: createCard("coins", "five"),
        captured: [createCard("cups", "five")],
      });

      expect(next.isRoundOver).toBe(true);
      expect(next.table).toEqual([]);
      expect(next.captured.cpu).toHaveLength(2);
      expect(next.scope.cpu).toBe(0);
      expect(next.lastPlay?.isScopa).toBe(false);
    });

    it("should sweep remaining table cards to the last capturer at round end without awarding a Scopa", () => {
      const state: ScopaRoundState = {
        roundNumber: 1,
        dealer: "cpu",
        currentTurn: "cpu",
        stock: [],
        table: [createCard("cups", "five"), createCard("clubs", "six")],
        hands: {
          human: [],
          cpu: [createCard("coins", "two")], // Must discard
        },
        captured: { human: [createCard("swords", "seven")], cpu: [] },
        scope: { human: 0, cpu: 0 },
        lastCapturer: "human",
        lastPlay: null,
        isRoundOver: false,
      };

      const next = applyMove(state, {
        card: createCard("coins", "two"),
        captured: [],
      });

      expect(next.isRoundOver).toBe(true);
      expect(next.table).toEqual([]);
      // Human (lastCapturer) sweeps the 3 remaining table cards (5, 6, and cpu's discarded 2)
      expect(next.captured.human).toHaveLength(4);
      expect(next.scope.human).toBe(0);
      expect(next.lastPlay?.sweptBy).toBe("human");
      expect(next.lastPlay?.sweptTableCards).toHaveLength(3);
    });

    it("should automatically re-deal 3 cards each when both hands empty and stock remains", () => {
      const stockCards = [
        createCard("coins", "ace"),
        createCard("coins", "two"),
        createCard("coins", "three"),
        createCard("cups", "ace"),
        createCard("cups", "two"),
        createCard("cups", "three"),
        createCard("swords", "ace"),
        createCard("swords", "two"),
        createCard("swords", "three"),
        createCard("clubs", "ace"),
        createCard("clubs", "two"),
        createCard("clubs", "three"),
      ];

      const state: ScopaRoundState = {
        roundNumber: 1,
        dealer: "cpu",
        currentTurn: "cpu",
        stock: stockCards,
        table: [createCard("swords", "king")],
        hands: {
          human: [],
          cpu: [createCard("clubs", "five")],
        },
        captured: { human: [], cpu: [] },
        scope: { human: 0, cpu: 0 },
        lastCapturer: null,
        lastPlay: null,
        isRoundOver: false,
      };

      const next = applyMove(state, {
        card: createCard("clubs", "five"),
        captured: [],
      });

      expect(next.isRoundOver).toBe(false);
      expect(next.hands.human).toHaveLength(3);
      expect(next.hands.cpu).toHaveLength(3);
      expect(next.stock).toHaveLength(6);
      expect(next.currentTurn).toBe("human");
    });

    it("should throw on illegal discard when a capture is available", () => {
      const state: ScopaRoundState = {
        roundNumber: 1,
        dealer: "cpu",
        currentTurn: "human",
        stock: [],
        table: [createCard("swords", "seven")],
        hands: {
          human: [createCard("coins", "seven")],
          cpu: [createCard("clubs", "two")],
        },
        captured: { human: [], cpu: [] },
        scope: { human: 0, cpu: 0 },
        lastCapturer: null,
        lastPlay: null,
        isRoundOver: false,
      };

      expect(() =>
        applyMove(state, { card: createCard("coins", "seven"), captured: [] }),
      ).toThrow(/Illegal move/);
    });

    it("should play a full 40-card round cleanly from start to finish conserving all 40 cards", () => {
      let state = dealInitialRound({
        roundNumber: 1,
        dealer: "cpu",
        deck: createDeck(),
      });

      let turns = 0;
      while (!state.isRoundOver) {
        const hand = state.hands[state.currentTurn];
        const moves = getAllLegalMoves(hand, state.table);
        expect(moves.length).toBeGreaterThan(0);
        state = applyMove(state, moves[0]);
        turns += 1;
        expect(turns).toBeLessThanOrEqual(36);
      }

      // 36 cards played from hands + 4 initial table cards = 40 total
      expect(turns).toBe(36);
      expect(state.stock).toHaveLength(0);
      expect(state.hands.human).toHaveLength(0);
      expect(state.hands.cpu).toHaveLength(0);
      expect(state.table).toHaveLength(0);
      expect(state.captured.human.length + state.captured.cpu.length).toBe(40);

      const allCapturedIds = new Set([
        ...state.captured.human,
        ...state.captured.cpu,
      ].map((c) => c.id));
      expect(allCapturedIds.size).toBe(40);
    });
  });

  describe("getBestPrimieraSelection & scoreRound", () => {
    it("should pick the highest Primiera card per suit (7 > 6 > Ace > 5 > ... > Face)", () => {
      const pile = [
        createCard("coins", "king"), // 10
        createCard("coins", "ace"), // 16
        createCard("coins", "six"), // 18
        createCard("cups", "seven"), // 21
        createCard("swords", "ace"), // 16
        createCard("swords", "five"), // 15
        createCard("clubs", "two"), // 12
      ];

      expect(getBestPrimieraSelection(pile)).toEqual({
        coins: "six",
        cups: "seven",
        swords: "ace",
        clubs: "two",
      });
    });

    it("should accurately score Carte, Denari, Settebello, Primiera, and Scope and integrate with recalculateGame", () => {
      const fullDeck = createDeck();
      // Give human 22 cards including 6 coins (with 7 of coins) and strong Primiera
      const humanCards = [
        ...fullDeck.filter((c) => c.suit === "coins" && c.rank <= 7), // 7 coins incl 7♦
        ...fullDeck.filter((c) => c.suit === "cups" && c.rank <= 5), // 5 cups
        ...fullDeck.filter((c) => c.suit === "swords" && c.rank <= 5), // 5 swords
        ...fullDeck.filter((c) => c.suit === "clubs" && c.rank <= 5), // 5 clubs
      ]; // total = 22
      const humanIds = new Set(humanCards.map((c) => c.id));
      const cpuCards = fullDeck.filter((c) => !humanIds.has(c.id)); // total = 18

      const { roundEntry, primiera } = scoreRound(
        {
          roundNumber: 1,
          captured: { human: humanCards, cpu: cpuCards },
          scope: { human: 2, cpu: 1 },
        },
        players,
      );

      expect(roundEntry.rawCounts).toEqual({
        human: { cards: 22, coins: 7 },
        cpu: { cards: 18, coins: 3 },
      });
      expect(roundEntry.carteWinnerId).toBe("human");
      expect(roundEntry.denariWinnerId).toBe("human");
      expect(roundEntry.settebelloWinnerId).toBe("human");
      // Human Primiera: 7♦(21) + A♥(16) + A♠(16) + A♣(16) = 69
      // CPU Primiera: K♦(10) + 7♥(21) + 7♠(21) + 7♣(21) = 73 -> CPU wins Primiera!
      expect(primiera.human.score).toBe(69);
      expect(primiera.cpu.score).toBe(73);
      expect(roundEntry.primieraWinnerId).toBe("cpu");

      // Human: 2 scope + Carte + Denari + Settebello = 5 pts
      // CPU: 1 scope + Primiera = 2 pts
      expect(roundEntry.roundTotals).toEqual({ human: 5, cpu: 2 });

      // Verify seamless integration with existing Scorecard recalculateGame
      const gameRecalc = recalculateGame(
        [roundEntry],
        [players.human, players.cpu],
        11,
      );
      expect(gameRecalc.recalculatedRounds[0].cumulativeTotals).toEqual({
        human: 5,
        cpu: 2,
      });
      expect(gameRecalc.isFinished).toBe(false);
    });

    it("should award 0 points on ties (20-20 cards, 5-5 coins, tied Primiera)", () => {
      const fullDeck = createDeck();
      const humanCards = [
        // Coins (5): 7, 5, 4, 3, 2 -> best 21
        createCard("coins", "seven"),
        createCard("coins", "five"),
        createCard("coins", "four"),
        createCard("coins", "three"),
        createCard("coins", "two"),
        // Cups (5): 6, 5, 4, 3, 2 -> best 18
        createCard("cups", "six"),
        createCard("cups", "five"),
        createCard("cups", "four"),
        createCard("cups", "three"),
        createCard("cups", "two"),
        // Swords (5): 7, 5, 4, 3, 2 -> best 21
        createCard("swords", "seven"),
        createCard("swords", "five"),
        createCard("swords", "four"),
        createCard("swords", "three"),
        createCard("swords", "two"),
        // Clubs (5): 6, 5, 4, 3, 2 -> best 18
        createCard("clubs", "six"),
        createCard("clubs", "five"),
        createCard("clubs", "four"),
        createCard("clubs", "three"),
        createCard("clubs", "two"),
      ]; // Human Primiera = 21 + 18 + 21 + 18 = 78
      const humanIds = new Set(humanCards.map((c) => c.id));
      const cpuCards = fullDeck.filter((c) => !humanIds.has(c.id));
      // CPU has: coins 6(18), cups 7(21), swords 6(18), clubs 7(21) -> Primiera = 78!

      const { roundEntry, primiera } = scoreRound(
        {
          roundNumber: 1,
          captured: { human: humanCards, cpu: cpuCards },
          scope: { human: 0, cpu: 0 },
        },
        players,
      );

      expect(roundEntry.rawCounts).toEqual({
        human: { cards: 20, coins: 5 },
        cpu: { cards: 20, coins: 5 },
      });
      expect(primiera.human.score).toBe(78);
      expect(primiera.cpu.score).toBe(78);
      expect(roundEntry.carteWinnerId).toBeNull();
      expect(roundEntry.denariWinnerId).toBeNull();
      expect(roundEntry.primieraWinnerId).toBeNull();
      expect(roundEntry.settebelloWinnerId).toBe("human");
      expect(roundEntry.roundTotals).toEqual({ human: 1, cpu: 0 });
    });

    it("should disqualify a player from Primiera if they are missing a suit", () => {
      const fullDeck = createDeck();
      // Give human NO clubs at all
      const humanCards = fullDeck.filter(
        (c) => c.suit !== "clubs" && c.rank <= 7,
      );
      const humanIds = new Set(humanCards.map((c) => c.id));
      const cpuCards = fullDeck.filter((c) => !humanIds.has(c.id));

      const { roundEntry, primiera } = scoreRound(
        {
          roundNumber: 1,
          captured: { human: humanCards, cpu: cpuCards },
          scope: { human: 0, cpu: 0 },
        },
        players,
      );

      expect(primiera.human.score).toBe(0);
      expect(primiera.cpu.score).toBeGreaterThan(0);
      expect(roundEntry.primieraWinnerId).toBe("cpu");
    });
  });
});
