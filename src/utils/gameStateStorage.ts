import type { GameState, LastGameSetup } from "../types";
import { loadGameHistory } from "./historyStorage";

export const STORAGE_KEY = "sweeper_active_game";
export const RECENT_PLAYERS_STORAGE_KEY = "sweeper_recent_players";
export const LAST_SETUP_STORAGE_KEY = "sweeper_last_game_setup";

/**
 * LocalStorage helpers for active game state
 */
export function saveGameState(game: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
  } catch (err) {
    console.error("Failed to save game state to localStorage", err);
  }
}

export function loadGameState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !Array.isArray(parsed.players) ||
      parsed.players.length === 0 ||
      !Array.isArray(parsed.rounds)
    ) {
      return null;
    }
    return parsed as GameState;
  } catch (err) {
    console.error("Failed to load game state from localStorage", err);
    return null;
  }
}

export function clearGameState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.error("Failed to clear game state from localStorage", err);
  }
}

export const PAUSED_GAMES_STORAGE_KEY = "sweeper_paused_games";

/**
 * LocalStorage helpers for paused games played at a later date
 */
export function loadPausedGames(): GameState[] {
  try {
    const raw = localStorage.getItem(PAUSED_GAMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (g): g is GameState =>
        Boolean(g) &&
        typeof g === "object" &&
        typeof g.id === "string" &&
        Array.isArray(g.players) &&
        g.players.length > 0 &&
        Array.isArray(g.rounds)
    );
  } catch (err) {
    console.error("Failed to load paused games from localStorage", err);
    return [];
  }
}

export function savePausedGame(game: GameState): GameState[] {
  try {
    const current = loadPausedGames();
    const gameToSave: GameState = {
      ...game,
      savedAt: Date.now(),
    };
    const existingIndex = current.findIndex((g) => g.id === game.id);
    let updated: GameState[];
    if (existingIndex >= 0) {
      updated = [...current];
      updated[existingIndex] = gameToSave;
    } else {
      updated = [gameToSave, ...current];
    }
    localStorage.setItem(PAUSED_GAMES_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.error("Failed to save paused game to localStorage", err);
    return loadPausedGames();
  }
}

export function deletePausedGame(id: string): GameState[] {
  try {
    const current = loadPausedGames();
    const updated = current.filter((g) => g.id !== id);
    localStorage.setItem(PAUSED_GAMES_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.error("Failed to delete paused game from localStorage", err);
    return loadPausedGames();
  }
}

export function clearAllPausedGames(): void {
  try {
    localStorage.removeItem(PAUSED_GAMES_STORAGE_KEY);
  } catch (err) {
    console.error("Failed to clear all paused games from localStorage", err);
  }
}

function normalizePlayerCount(count: number): 2 | 3 | 4 {
  if (count === 3 || count === 4) return count;
  return 2;
}

/**
 * Remembered player names helpers for GameSetup
 */
export function saveRecentPlayerNames(
  playerCount: number,
  names: string[],
  isTeams: boolean = false,
): void {
  try {
    const raw = localStorage.getItem(RECENT_PLAYERS_STORAGE_KEY);
    const existing = raw ? JSON.parse(raw) : {};
    const storageKey = isTeams ? `${playerCount}_teams` : String(playerCount);
    existing[storageKey] = names;
    localStorage.setItem(RECENT_PLAYERS_STORAGE_KEY, JSON.stringify(existing));
  } catch (err) {
    console.error("Failed to save recent player names to localStorage", err);
  }
}

export function loadRecentPlayerNames(
  playerCount: number,
  isTeams: boolean = false,
): string[] | null {
  try {
    const raw = localStorage.getItem(RECENT_PLAYERS_STORAGE_KEY);
    const storageKey = isTeams ? `${playerCount}_teams` : String(playerCount);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed[storageKey]) && parsed[storageKey].length > 0) {
        return parsed[storageKey];
      }
    }
    // Fallback: check most recent matching game from history
    const history = loadGameHistory();
    const matchingGame = history.find((g) => {
      const gameIsTeams = Boolean(g.settings?.isTeams);
      if (isTeams) {
        return gameIsTeams && g.players.length === 2;
      }
      return (
        !gameIsTeams &&
        g.players.length === (playerCount === 4 ? 4 : playerCount)
      );
    });
    if (matchingGame) {
      return matchingGame.players.map((p) => p.name);
    }
    return null;
  } catch (err) {
    console.error("Failed to load recent player names from localStorage", err);
    return null;
  }
}

/**
 * Last game setup persistence (player count, team mode, target score, names)
 */
export function extractGameSetup(game: GameState): LastGameSetup {
  const playerCount = normalizePlayerCount(
    game.settings?.playerCount ?? game.players.length,
  );
  const isTeams = playerCount === 4 && Boolean(game.settings?.isTeams);
  const targetScore =
    typeof game.settings?.targetScore === "number" &&
    game.settings.targetScore > 0
      ? game.settings.targetScore
      : 11;

  return {
    playerCount,
    isTeams,
    targetScore,
    playerNames: game.players.map((p) => p.name),
  };
}

export function saveLastGameSetup(setup: LastGameSetup): void {
  try {
    const playerCount = normalizePlayerCount(setup.playerCount);
    const normalized: LastGameSetup = {
      playerCount,
      isTeams: playerCount === 4 && Boolean(setup.isTeams),
      targetScore:
        typeof setup.targetScore === "number" && setup.targetScore > 0
          ? setup.targetScore
          : 11,
      playerNames: setup.playerNames,
    };
    localStorage.setItem(LAST_SETUP_STORAGE_KEY, JSON.stringify(normalized));
  } catch (err) {
    console.error("Failed to save last game setup to localStorage", err);
  }
}

export function loadLastGameSetup(): LastGameSetup | null {
  try {
    const raw = localStorage.getItem(LAST_SETUP_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed === "object" &&
        (parsed.playerCount === 2 ||
          parsed.playerCount === 3 ||
          parsed.playerCount === 4) &&
        Array.isArray(parsed.playerNames)
      ) {
        const playerNames = parsed.playerNames.filter(
          (n: unknown): n is string => typeof n === "string" && n.length > 0,
        );
        if (playerNames.length >= 2) {
          const playerCount = parsed.playerCount as 2 | 3 | 4;
          return {
            playerCount,
            isTeams: playerCount === 4 && Boolean(parsed.isTeams),
            targetScore:
              typeof parsed.targetScore === "number" && parsed.targetScore > 0
                ? parsed.targetScore
                : 11,
            playerNames,
          };
        }
      }
    }

    // Fallback: check most recent finished game from history
    const history = loadGameHistory();
    const latestGame = history[0];
    if (latestGame && latestGame.players.length >= 2) {
      const playerCount = normalizePlayerCount(
        latestGame.settings?.playerCount ?? latestGame.players.length,
      );
      const isTeams = playerCount === 4 && Boolean(latestGame.settings?.isTeams);
      const targetScore =
        typeof latestGame.settings?.targetScore === "number" &&
        latestGame.settings.targetScore > 0
          ? latestGame.settings.targetScore
          : 11;
      return {
        playerCount,
        isTeams,
        targetScore,
        playerNames: latestGame.players.map((p) => p.name),
      };
    }

    return null;
  } catch (err) {
    console.error("Failed to load last game setup from localStorage", err);
    return null;
  }
}
