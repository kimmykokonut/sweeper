import { describe, it, expect, beforeEach, vi } from "vitest";
import type { ActiveCpuMatch } from "../types";
import {
  CPU_ACTIVE_GAME_STORAGE_KEY,
  CPU_LAST_SETUP_STORAGE_KEY,
  PLAY_TUTORIAL_SEEN_KEY,
  clearActiveCpuMatch,
  loadActiveCpuMatch,
  loadLastCpuSetup,
  loadPlayTutorialSeen,
  saveActiveCpuMatch,
  saveLastCpuSetup,
  savePlayTutorialSeen,
} from "./cpuGameStorage";
import { createDeck, dealInitialRound } from "./scopaEngine";

describe("cpuGameStorage", () => {
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => mockStorage[key] ?? null,
      setItem: (key: string, value: string) => {
        mockStorage[key] = value.toString();
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
    });
  });

  const createSampleCpuMatch = (): ActiveCpuMatch => ({
    id: "cpu_match_1",
    createdAt: 1700000000,
    source: "cpu",
    cpuDifficulty: "smart",
    players: [
      { id: "human", name: "You" },
      { id: "cpu", name: "CPU" },
    ],
    settings: { playerCount: 2, targetScore: 11 },
    rounds: [],
    winnerId: null,
    isFinished: false,
    currentRound: dealInitialRound({
      roundNumber: 1,
      dealer: "cpu",
      deck: createDeck(),
    }),
    lastRoundResult: null,
  });

  describe("active CPU match storage", () => {
    it("should save, load, and clear an active CPU match", () => {
      expect(loadActiveCpuMatch()).toBeNull();

      const match = createSampleCpuMatch();
      saveActiveCpuMatch(match);

      const loaded = loadActiveCpuMatch();
      expect(loaded).toEqual(match);

      clearActiveCpuMatch();
      expect(loadActiveCpuMatch()).toBeNull();
    });

    it("should return null on corrupted JSON or malformed match data", () => {
      mockStorage[CPU_ACTIVE_GAME_STORAGE_KEY] = "{broken-json";
      expect(loadActiveCpuMatch()).toBeNull();

      mockStorage[CPU_ACTIVE_GAME_STORAGE_KEY] = JSON.stringify({
        id: "bad_match",
        source: "scorecard",
      });
      expect(loadActiveCpuMatch()).toBeNull();
    });
  });

  describe("last CPU setup storage", () => {
    it("should save and load player name, target score, and difficulty", () => {
      expect(loadLastCpuSetup()).toBeNull();

      saveLastCpuSetup({
        playerName: "Marco",
        targetScore: 21,
        difficulty: "casual",
      });

      expect(loadLastCpuSetup()).toEqual({
        playerName: "Marco",
        targetScore: 21,
        difficulty: "casual",
      });
    });

    it("should default empty player name to 'You' and handle corrupted JSON", () => {
      saveLastCpuSetup({
        playerName: "   ",
        targetScore: 11,
        difficulty: "smart",
      });

      expect(loadLastCpuSetup()?.playerName).toBe("You");

      mockStorage[CPU_LAST_SETUP_STORAGE_KEY] = "not-json";
      expect(loadLastCpuSetup()).toBeNull();
    });
  });

  describe("play tutorial seen storage", () => {
    it("should default to false and persist seen preference", () => {
      expect(loadPlayTutorialSeen()).toBe(false);

      savePlayTutorialSeen(true);
      expect(mockStorage[PLAY_TUTORIAL_SEEN_KEY]).toBe("true");
      expect(loadPlayTutorialSeen()).toBe(true);

      savePlayTutorialSeen(false);
      expect(mockStorage[PLAY_TUTORIAL_SEEN_KEY]).toBe("false");
      expect(loadPlayTutorialSeen()).toBe(false);
    });
  });
});
