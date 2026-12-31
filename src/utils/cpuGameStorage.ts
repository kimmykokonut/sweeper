import type { ActiveCpuMatch, CpuDifficulty, CpuGameSetup } from "../types";

export const CPU_ACTIVE_GAME_STORAGE_KEY = "sweeper_active_cpu_game";
export const CPU_LAST_SETUP_STORAGE_KEY = "sweeper_last_cpu_setup";
export const PLAY_TUTORIAL_SEEN_KEY = "sweeper_play_tutorial_seen";

function isValidDifficulty(val: unknown): val is CpuDifficulty {
  return val === "casual" || val === "smart";
}

/**
 * Saves an active Vs. CPU match to its own localStorage slot so it never
 * interferes with an in-progress Scorecard match (`sweeper_active_game`).
 */
export function saveActiveCpuMatch(match: ActiveCpuMatch): void {
  try {
    localStorage.setItem(CPU_ACTIVE_GAME_STORAGE_KEY, JSON.stringify(match));
  } catch (err) {
    console.error("Failed to save active CPU match to localStorage", err);
  }
}

export function loadActiveCpuMatch(): ActiveCpuMatch | null {
  try {
    const raw = localStorage.getItem(CPU_ACTIVE_GAME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);

    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.id !== "string" ||
      parsed.source !== "cpu" ||
      !isValidDifficulty(parsed.cpuDifficulty) ||
      !Array.isArray(parsed.players) ||
      parsed.players.length !== 2 ||
      !Array.isArray(parsed.rounds) ||
      !parsed.currentRound ||
      typeof parsed.currentRound !== "object" ||
      !Array.isArray(parsed.currentRound.table) ||
      !Array.isArray(parsed.currentRound.stock) ||
      !parsed.currentRound.hands ||
      !Array.isArray(parsed.currentRound.hands.human) ||
      !Array.isArray(parsed.currentRound.hands.cpu)
    ) {
      return null;
    }

    return parsed as ActiveCpuMatch;
  } catch (err) {
    console.error("Failed to load active CPU match from localStorage", err);
    return null;
  }
}

export function clearActiveCpuMatch(): void {
  try {
    localStorage.removeItem(CPU_ACTIVE_GAME_STORAGE_KEY);
  } catch (err) {
    console.error("Failed to clear active CPU match from localStorage", err);
  }
}

export function saveLastCpuSetup(setup: CpuGameSetup): void {
  try {
    const normalized: CpuGameSetup = {
      playerName: setup.playerName.trim() || "You",
      targetScore:
        typeof setup.targetScore === "number" && setup.targetScore > 0
          ? setup.targetScore
          : 11,
      difficulty: isValidDifficulty(setup.difficulty)
        ? setup.difficulty
        : "smart",
    };
    localStorage.setItem(
      CPU_LAST_SETUP_STORAGE_KEY,
      JSON.stringify(normalized),
    );
  } catch (err) {
    console.error("Failed to save last CPU setup to localStorage", err);
  }
}

export function loadLastCpuSetup(): CpuGameSetup | null {
  try {
    const raw = localStorage.getItem(CPU_LAST_SETUP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);

    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.playerName !== "string" ||
      typeof parsed.targetScore !== "number" ||
      parsed.targetScore <= 0 ||
      !isValidDifficulty(parsed.difficulty)
    ) {
      return null;
    }

    return {
      playerName: parsed.playerName.trim() || "You",
      targetScore: parsed.targetScore,
      difficulty: parsed.difficulty,
    };
  } catch (err) {
    console.error("Failed to load last CPU setup from localStorage", err);
    return null;
  }
}

export function loadPlayTutorialSeen(): boolean {
  try {
    return localStorage.getItem(PLAY_TUTORIAL_SEEN_KEY) === "true";
  } catch {
    return false;
  }
}

export function savePlayTutorialSeen(seen: boolean): void {
  try {
    localStorage.setItem(PLAY_TUTORIAL_SEEN_KEY, seen ? "true" : "false");
  } catch {
    // Ignore storage errors (e.g., private browsing quota)
  }
}
