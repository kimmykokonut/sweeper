import { describe, it, expect } from "vitest";
import type { ScopaRoundState } from "../types";
import { chooseCpuMove, evaluateCpuMove } from "./scopaCpu";
import {
  applyMove,
  createCard,
  createDeck,
  dealInitialRound,
} from "./scopaEngine";

function buildRoundState(
  overrides: Partial<ScopaRoundState> = {},
): ScopaRoundState {
  return {
    roundNumber: 1,
    dealer: "human",
    currentTurn: "cpu",
    stock: [createCard("clubs", "king"), createCard("swords", "king")],
    table: [],
    hands: {
      human: [createCard("clubs", "two"), createCard("swords", "three")],
      cpu: [],
    },
    captured: { human: [], cpu: [] },
    scope: { human: 0, cpu: 0 },
    lastCapturer: null,
    lastPlay: null,
    isRoundOver: false,
    ...overrides,
  };
}

describe("scopaCpu", () => {
  describe("smart difficulty", () => {
    it("should prioritize scoring a Scopa over a regular capture", () => {
      const state = buildRoundState({
        table: [createCard("cups", "three"), createCard("clubs", "four")],
        hands: {
          human: [createCard("swords", "king")],
          cpu: [
            createCard("swords", "seven"), // Clears table (3+4) -> Scopa!
            createCard("coins", "four"), // Only captures 4♣, leaves 3♥
          ],
        },
      });

      const move = chooseCpuMove(state, "smart", () => 0);
      expect(move.card.id).toBe("swords-seven");
      expect(move.captured.map((c) => c.id)).toEqual([
        "cups-three",
        "clubs-four",
      ]);
    });

    it("should prioritize capturing the Settebello over a non-coin single capture", () => {
      const state = buildRoundState({
        table: [
          createCard("coins", "seven"), // Settebello!
          createCard("clubs", "seven"),
          createCard("swords", "king"),
        ],
        hands: {
          human: [createCard("cups", "two")],
          cpu: [createCard("cups", "seven")],
        },
      });

      const move = chooseCpuMove(state, "smart", () => 0);
      expect(move.card.id).toBe("cups-seven");
      expect(move.captured.map((c) => c.id)).toEqual(["coins-seven"]);
    });

    it("should prefer capturing a Coin card over a non-Coin card of equal rank", () => {
      const state = buildRoundState({
        table: [
          createCard("clubs", "five"),
          createCard("coins", "five"),
          createCard("swords", "king"),
        ],
        hands: {
          human: [createCard("cups", "two")],
          cpu: [createCard("cups", "five")],
        },
      });

      const move = chooseCpuMove(state, "smart", () => 0);
      expect(move.captured.map((c) => c.id)).toEqual(["coins-five"]);
    });

    it("should never discard the Settebello when a safer discard exists", () => {
      const state = buildRoundState({
        table: [createCard("swords", "horse"), createCard("clubs", "five")], // sum 14 -> safe
        hands: {
          human: [createCard("cups", "two")],
          cpu: [
            createCard("coins", "seven"), // Settebello
            createCard("cups", "jack"), // Safe face card
          ],
        },
      });

      const move = chooseCpuMove(state, "smart", () => 0);
      expect(move.card.id).toBe("cups-jack");
      expect(move.captured).toEqual([]);
    });

    it("should avoid discarding a card that leaves table sum <= 10 (Scopa risk) when a safer discard exists", () => {
      const state = buildRoundState({
        table: [createCard("swords", "six")],
        hands: {
          human: [createCard("cups", "horse")],
          cpu: [
            createCard("clubs", "three"), // Leaves 6+3=9 -> Scopa risk!
            createCard("clubs", "horse"), // Leaves 6+9=15 -> Safe from Scopa
          ],
        },
      });

      const move = chooseCpuMove(state, "smart", () => 0);
      expect(move.card.id).toBe("clubs-horse");
      expect(move.captured).toEqual([]);
    });

    it("should recognize when all 4 cards of a table sum are already seen (no Scopa risk)", () => {
      // Table has 6♠; discarding 3♣ makes sum 9.
      // All four 9s (horses) are already captured, so human CANNOT sweep a 9!
      const allHorses = [
        createCard("coins", "horse"),
        createCard("cups", "horse"),
        createCard("swords", "horse"),
        createCard("clubs", "horse"),
      ];

      const riskyState = buildRoundState({
        table: [createCard("swords", "six")],
        hands: {
          human: [createCard("cups", "two")],
          cpu: [createCard("clubs", "three")],
        },
        captured: { human: [], cpu: [] },
      });

      const safeState = buildRoundState({
        table: [createCard("swords", "six")],
        hands: {
          human: [createCard("cups", "two")],
          cpu: [createCard("clubs", "three")],
        },
        captured: { human: allHorses.slice(0, 2), cpu: allHorses.slice(2) },
      });

      const discardThree = { card: createCard("clubs", "three"), captured: [] };
      expect(evaluateCpuMove(safeState, discardThree)).toBeGreaterThan(
        evaluateCpuMove(riskyState, discardThree),
      );
    });
  });

  describe("casual difficulty", () => {
    it("should prefer capturing over discarding when a capture is available", () => {
      const state = buildRoundState({
        table: [createCard("swords", "four"), createCard("clubs", "king")],
        hands: {
          human: [createCard("cups", "two")],
          cpu: [
            createCard("cups", "four"), // Can capture 4♠
            createCard("cups", "two"), // Discard only
          ],
        },
      });

      const move = chooseCpuMove(state, "casual", () => 0.99);
      expect(move.card.id).toBe("cups-four");
      expect(move.captured.map((c) => c.id)).toEqual(["swords-four"]);
    });

    it("should pick a valid discard when no captures exist", () => {
      const state = buildRoundState({
        table: [createCard("swords", "king")],
        hands: {
          human: [createCard("cups", "two")],
          cpu: [createCard("cups", "three"), createCard("clubs", "five")],
        },
      });

      const move = chooseCpuMove(state, "casual", () => 0.6);
      expect(move.card.id).toBe("clubs-five");
      expect(move.captured).toEqual([]);
    });
  });

  describe("full round simulation & error handling", () => {
    it("should throw when CPU hand is empty", () => {
      const state = buildRoundState({
        hands: { human: [createCard("cups", "two")], cpu: [] },
      });
      expect(() => chooseCpuMove(state, "smart")).toThrow(/no legal moves/);
    });

    it("should play full 40-card rounds cleanly for both casual and smart CPU", () => {
      for (const difficulty of ["casual", "smart"] as const) {
        let state = dealInitialRound({
          roundNumber: 1,
          dealer: "human",
          deck: createDeck(),
        });

        while (!state.isRoundOver) {
          if (state.currentTurn === "cpu") {
            const cpuMove = chooseCpuMove(state, difficulty, () => 0.25);
            state = applyMove(state, cpuMove);
          } else {
            // Simulate human using casual CPU as well by swapping perspective temporarily
            const swapped: ScopaRoundState = {
              ...state,
              currentTurn: "cpu",
              hands: { human: state.hands.cpu, cpu: state.hands.human },
              captured: {
                human: state.captured.cpu,
                cpu: state.captured.human,
              },
            };
            const humanMove = chooseCpuMove(swapped, "casual", () => 0.5);
            state = applyMove(state, humanMove);
          }
        }

        expect(state.captured.human.length + state.captured.cpu.length).toBe(
          40,
        );
      }
    });
  });
});
