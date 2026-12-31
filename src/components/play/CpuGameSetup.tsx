import { useState } from "react";
import type { ActiveCpuMatch, CpuDifficulty, CpuGameSetup } from "../../types";
import { CARD_DATA } from "../../utils/cardData";
import {
  loadLastCpuSetup,
  saveLastCpuSetup,
} from "../../utils/cpuGameStorage";

interface CpuGameSetupProps {
  existingMatch: ActiveCpuMatch | null;
  onResume: () => void;
  onDiscardExisting: () => void;
  onStartNewMatch: (setup: CpuGameSetup) => void;
}

export default function CpuGameSetup({
  existingMatch,
  onResume,
  onDiscardExisting,
  onStartNewMatch,
}: CpuGameSetupProps) {
  const [savedSetup] = useState<CpuGameSetup | null>(() => loadLastCpuSetup());

  const [playerName, setPlayerName] = useState<string>(
    savedSetup?.playerName ?? "You",
  );
  const [difficulty, setDifficulty] = useState<CpuDifficulty>(
    savedSetup?.difficulty ?? "smart",
  );
  const [targetScore, setTargetScore] = useState<number>(
    savedSetup?.targetScore === 21 ? 21 : 11,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalSetup: CpuGameSetup = {
      playerName: playerName.trim() || "You",
      targetScore,
      difficulty,
    };
    saveLastCpuSetup(finalSetup);
    onStartNewMatch(finalSetup);
  };

  const latestRound = existingMatch?.rounds[existingMatch.rounds.length - 1];
  const existingHuman = existingMatch?.players[0];
  const existingCpu = existingMatch?.players[1];

  return (
    <div className="w-full max-w-lg mx-auto flex-1 flex flex-col justify-center gap-4 sm:gap-5 my-auto px-4 py-3 sm:py-5 min-h-0 overflow-y-auto text-white">
      {/* Header */}
      <div className="text-center shrink-0">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Let&apos;s play Scopa!
        </h1>
      </div>

      {/* Suit Badges Row (matches GameSetup) */}
      <div
        aria-hidden="true"
        className="flex items-center justify-center gap-3.5 sm:gap-4 shrink-0 py-0.5 select-none"
      >
        {(["coins", "cups", "swords", "clubs"] as const).map((suit) => (
          <div
            key={suit}
            className="flex items-center justify-center size-9 sm:size-10 rounded-full bg-amber-50/95 border border-yellow-400/80 shadow-md p-0.25"
          >
            <img
              src={CARD_DATA[suit].icon}
              alt=""
              className="size-full object-contain drop-shadow-xs"
            />
          </div>
        ))}
      </div>

      {/* Resume Unfinished Match Banner */}
      {existingMatch && !existingMatch.isFinished && existingHuman && existingCpu && (
        <div className="rounded-2xl border border-yellow-400/70 bg-emerald-950/90 p-3.5 shadow-md space-y-2.5 animate-fade-in">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-white font-bold text-base leading-tight">
                  Match in Progress
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-900/90 border border-emerald-700/70 text-emerald-200">
                  Round {existingMatch.currentRound.roundNumber}
                </span>
              </div>
              <p className="text-sm text-emerald-100 flex flex-wrap items-center gap-x-2">
                <span className="whitespace-nowrap">
                  <span className="font-medium text-emerald-200/90">
                    {existingHuman.name}:{" "}
                  </span>
                  <span className="text-yellow-300 font-bold">
                    {latestRound?.cumulativeTotals[existingHuman.id] ?? 0} pts
                  </span>
                </span>
                <span className="text-emerald-500/80" aria-hidden="true">
                  •
                </span>
                <span className="whitespace-nowrap">
                  <span className="font-medium text-emerald-200/90">
                    Computer:{" "}
                  </span>
                  <span className="text-yellow-300 font-bold">
                    {latestRound?.cumulativeTotals[existingCpu.id] ?? 0} pts
                  </span>
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={onDiscardExisting}
              title="Discard match in progress"
              aria-label="Discard CPU match in progress"
              className="text-emerald-400 hover:text-red-300 p-1.5 rounded-lg hover:bg-emerald-900/60 transition-colors cursor-pointer shrink-0"
            >
              <svg
                className="size-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          </div>
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[44px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-emerald-950 font-bold text-sm sm:text-base shadow-sm transition-transform hover:scale-[1.01] active:scale-98 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Resume Match
          </button>
        </div>
      )}

      {/* Setup Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-emerald-950/80 border border-emerald-700/80 p-4 sm:p-5 shadow-xl space-y-4"
      >
        {/* Player Name */}
        <div className="space-y-1.5">
          <label
            htmlFor="cpu-player-name"
            className="block text-sm font-bold text-emerald-100"
          >
            Your Name
          </label>
          <input
            id="cpu-player-name"
            type="text"
            maxLength={20}
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="You"
            className="w-full min-h-[44px] rounded-xl bg-emerald-900/80 border border-emerald-700 px-3.5 py-2 text-white placeholder:text-emerald-400/70 font-medium focus:outline-none focus:ring-2 focus:ring-yellow-400"
          />
        </div>

        {/* CPU Difficulty */}
        <div className="space-y-1.5">
          <span className="block text-sm font-bold text-emerald-100">
            CPU Difficulty
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { id: "casual", label: "Casual", desc: "Relaxed play" },
                { id: "smart", label: "Smart", desc: "Strategic CPU" },
              ] as const
            ).map((opt) => {
              const active = difficulty === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDifficulty(opt.id)}
                  aria-pressed={active}
                  className={`min-h-[54px] rounded-xl px-3 py-2 text-center border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 ${
                    active
                      ? "bg-yellow-400/15 border-2 border-yellow-400 text-yellow-300 shadow-sm"
                      : "bg-emerald-900/60 border-emerald-700/80 text-emerald-100 hover:bg-emerald-900"
                  }`}
                >
                  <div className="font-bold text-sm sm:text-base leading-tight">
                    {opt.label}
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      active ? "text-yellow-200/85" : "text-emerald-300/80"
                    }`}
                  >
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Target Score */}
        <div className="space-y-1.5">
          <span className="block text-sm font-bold text-emerald-100">
            Target Score
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {([11, 21] as const).map((pts) => {
              const active = targetScore === pts;
              return (
                <button
                  key={pts}
                  type="button"
                  onClick={() => setTargetScore(pts)}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-xl px-3 py-2 font-bold text-sm sm:text-base border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 ${
                    active
                      ? "bg-yellow-400/15 border-2 border-yellow-400 text-yellow-300 shadow-sm"
                      : "bg-emerald-900/60 border-emerald-700/80 text-emerald-100 hover:bg-emerald-900"
                  }`}
                >
                  {pts} Points
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-emerald-950 font-extrabold text-base shadow-lg transition-transform hover:scale-[1.01] active:scale-98 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          Deal Cards
        </button>
      </form>
    </div>
  );
}
