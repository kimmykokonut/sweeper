import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderToString } from "react-dom/server";
import GameSetup from "./GameSetup";
import { saveLastGameSetup } from "../utils/scorecardHelpers";

describe("GameSetup", () => {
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

  it("defaults to 2 players when no previous setup exists", () => {
    const html = renderToString(
      <GameSetup
        existingGame={null}
        onResume={() => {}}
        onStartNewGame={() => {}}
      />,
    );

    expect(html).toContain('id="player-name-0"');
    expect(html).toContain('id="player-name-1"');
    expect(html).not.toContain('id="player-name-2"');
    expect(html).toContain('value="Player 1"');
    expect(html).toContain('value="Player 2"');
  });

  it("pre-populates 3 players and their names from initialSetup after a 3-player game", () => {
    const html = renderToString(
      <GameSetup
        existingGame={null}
        initialSetup={{
          settings: {
            playerCount: 3,
            isTeams: false,
            targetScore: 11,
          },
          playerNames: ["Alice", "Bob", "Charlie"],
        }}
        onResume={() => {}}
        onStartNewGame={() => {}}
      />,
    );

    expect(html).toContain('id="player-name-0"');
    expect(html).toContain('id="player-name-1"');
    expect(html).toContain('id="player-name-2"');
    expect(html).not.toContain('id="player-name-3"');
    expect(html).toContain('value="Alice"');
    expect(html).toContain('value="Bob"');
    expect(html).toContain('value="Charlie"');
  });

  it("loads persisted 3-player setup and custom target score from localStorage", () => {
    saveLastGameSetup({
      settings: {
        playerCount: 3,
        isTeams: false,
        targetScore: 21,
      },
      playerNames: ["Marco", "Giulia", "Luca"],
    });

    const html = renderToString(
      <GameSetup
        existingGame={null}
        onResume={() => {}}
        onStartNewGame={() => {}}
      />,
    );

    expect(html).toContain('id="player-name-2"');
    expect(html).toContain('value="Marco"');
    expect(html).toContain('value="Giulia"');
    expect(html).toContain('value="Luca"');
    expect(html).toContain('value="21"');
  });

  it("restores 4-player team mode with saved team names", () => {
    const html = renderToString(
      <GameSetup
        existingGame={null}
        initialSetup={{
          settings: {
            playerCount: 4,
            isTeams: true,
            targetScore: 11,
          },
          playerNames: ["Team Nord", "Team Sud"],
        }}
        onResume={() => {}}
        onStartNewGame={() => {}}
      />,
    );

    expect(html).toContain("Team Names");
    expect(html).toContain('value="Team Nord"');
    expect(html).toContain('value="Team Sud"');
    expect(html).not.toContain('id="player-name-2"');
  });
});
