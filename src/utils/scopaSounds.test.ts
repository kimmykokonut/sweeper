import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  SOUND_MUTED_STORAGE_KEY,
  loadSoundMuted,
  playCardCapture,
  playCardDeal,
  playCardPlace,
  playCardSelect,
  playCpuScopaSound,
  playMatchLoseSound,
  playMatchWinSound,
  playRoundCompleteSound,
  playScopaSound,
  playSettebelloSound,
  saveSoundMuted,
} from "./scopaSounds";

describe("scopaSounds", () => {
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

  it("should default sound mute preference to false and persist changes", () => {
    expect(loadSoundMuted()).toBe(false);

    saveSoundMuted(true);
    expect(mockStorage[SOUND_MUTED_STORAGE_KEY]).toBe("true");
    expect(loadSoundMuted()).toBe(true);

    saveSoundMuted(false);
    expect(mockStorage[SOUND_MUTED_STORAGE_KEY]).toBe("false");
    expect(loadSoundMuted()).toBe(false);
  });

  it("should no-op safely in environments without AudioContext or when muted", () => {
    expect(() => playCardSelect(true)).not.toThrow();
    expect(() => playCardPlace(false)).not.toThrow();
    expect(() => playCardCapture(false)).not.toThrow();
    expect(() => playCardDeal(false)).not.toThrow();
    expect(() => playScopaSound(false)).not.toThrow();
    expect(() => playCpuScopaSound(false)).not.toThrow();
    expect(() => playSettebelloSound(false)).not.toThrow();
    expect(() => playRoundCompleteSound(false)).not.toThrow();
    expect(() => playMatchWinSound(false)).not.toThrow();
    expect(() => playMatchLoseSound(false)).not.toThrow();
  });
});
