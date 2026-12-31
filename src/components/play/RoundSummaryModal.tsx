import type { ActiveCpuMatch, ScopaRoundResult } from "../../types";
import WinCelebration from "../WinCelebration";

interface RoundSummaryModalProps {
  match: ActiveCpuMatch;
  roundResult: ScopaRoundResult;
  onNextRound: () => void;
  onPlayAgain: () => void;
  onViewHistory: () => void;
  onExit: () => void;
}

export default function RoundSummaryModal({
  match,
  roundResult,
  onNextRound,
  onPlayAgain,
  onViewHistory,
  onExit,
}: RoundSummaryModalProps) {
  const human = match.players[0];
  const cpu = match.players[1];
  const { roundEntry, primiera } = roundResult;

  const latestRound = match.rounds[match.rounds.length - 1];
  const humanTotal = latestRound?.cumulativeTotals[human.id] ?? 0;
  const cpuTotal = latestRound?.cumulativeTotals[cpu.id] ?? 0;

  const humanRoundPts = roundEntry.roundTotals[human.id] ?? 0;
  const cpuRoundPts = roundEntry.roundTotals[cpu.id] ?? 0;

  const humanCards = roundEntry.rawCounts?.[human.id]?.cards ?? 0;
  const cpuCards = roundEntry.rawCounts?.[cpu.id]?.cards ?? 0;
  const humanCoins = roundEntry.rawCounts?.[human.id]?.coins ?? 0;
  const cpuCoins = roundEntry.rawCounts?.[cpu.id]?.coins ?? 0;

  const humanScope = roundEntry.scope[human.id] ?? 0;
  const cpuScope = roundEntry.scope[cpu.id] ?? 0;

  const humanWonMatch = match.isFinished && match.winnerId === human.id;
  const cpuWonMatch = match.isFinished && match.winnerId === cpu.id;

  const rows: Array<{
    label: string;
    isTie?: boolean;
    humanStat?: string;
    humanBonus?: string;
    cpuStat?: string;
    cpuBonus?: string;
  }> = [
    {
      label: "Most Cards",
      isTie: roundEntry.carteWinnerId === null,
      humanStat: String(humanCards),
      humanBonus: roundEntry.carteWinnerId === human.id ? "+1" : undefined,
      cpuStat: String(cpuCards),
      cpuBonus: roundEntry.carteWinnerId === cpu.id ? "+1" : undefined,
    },
    {
      label: "Most Coins",
      isTie: roundEntry.denariWinnerId === null,
      humanStat: String(humanCoins),
      humanBonus: roundEntry.denariWinnerId === human.id ? "+1" : undefined,
      cpuStat: String(cpuCoins),
      cpuBonus: roundEntry.denariWinnerId === cpu.id ? "+1" : undefined,
    },
    {
      label: "Settebello",
      humanStat: roundEntry.settebelloWinnerId === human.id ? undefined : "—",
      humanBonus: roundEntry.settebelloWinnerId === human.id ? "+1" : undefined,
      cpuStat: roundEntry.settebelloWinnerId === cpu.id ? undefined : "—",
      cpuBonus: roundEntry.settebelloWinnerId === cpu.id ? "+1" : undefined,
    },
    {
      label: "Primiera",
      isTie: roundEntry.primieraWinnerId === null,
      humanStat: primiera.human.score > 0 ? String(primiera.human.score) : "—",
      humanBonus: roundEntry.primieraWinnerId === human.id ? "+1" : undefined,
      cpuStat: primiera.cpu.score > 0 ? String(primiera.cpu.score) : "—",
      cpuBonus: roundEntry.primieraWinnerId === cpu.id ? "+1" : undefined,
    },
    {
      label: "Scope 🧹",
      humanStat: humanScope > 0 ? undefined : "—",
      humanBonus: humanScope > 0 ? `+${humanScope}` : undefined,
      cpuStat: cpuScope > 0 ? undefined : "—",
      cpuBonus: cpuScope > 0 ? `+${cpuScope}` : undefined,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="round-summary-title"
      className="fixed inset-0 z-[55] bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in overflow-hidden"
    >
      {humanWonMatch && <WinCelebration />}

      <div className="relative z-20 w-full max-w-sm rounded-2xl bg-emerald-900 border border-emerald-700 shadow-2xl text-white overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)]">
        {/* Header */}
        <div className="px-4 py-3.5 bg-emerald-950/90 border-b border-emerald-800 text-center shrink-0">
          {match.isFinished ? (
            <>
              <p className="text-xs font-bold uppercase tracking-wider text-yellow-300">
                Match Complete
              </p>
              <h2
                id="round-summary-title"
                className="text-xl sm:text-2xl font-extrabold text-white mt-0.5"
              >
                {humanWonMatch ? (
                  <>
                    <span className="animate-trophy-pop mr-1.5" aria-hidden="true">
                      🏆
                    </span>
                    {human.name} Wins!
                  </>
                ) : cpuWonMatch ? (
                  <>
                    <span className="animate-trophy-pop mr-1.5" aria-hidden="true">
                      🤖
                    </span>
                    CPU Wins!
                  </>
                ) : (
                  "Match Complete"
                )}
              </h2>
            </>
          ) : (
            <h2
              id="round-summary-title"
              className="text-lg sm:text-xl font-extrabold text-white"
            >
              Round {roundEntry.roundNumber} Complete
            </h2>
          )}
        </div>

        {/* Body: Single Clean Unified Breakdown + Totals Table */}
        <div className="p-3.5 sm:p-4 space-y-2.5 overflow-y-auto">
          <div className="rounded-xl bg-emerald-950/80 border border-emerald-800/80 overflow-hidden text-xs sm:text-sm">
            {/* Table Header (Round Points inline beside each player name) */}
            <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-1 px-3 py-2 bg-emerald-950 border-b border-emerald-800/80 font-bold text-emerald-200 items-center">
              <span>Category</span>
              <span className="flex items-baseline justify-center gap-1 min-w-0">
                <span className="truncate">{human.name}</span>
                {humanRoundPts > 0 && (
                  <span className="text-yellow-300 text-xs shrink-0 tabular-nums">
                    +{humanRoundPts}
                  </span>
                )}
              </span>
              <span className="flex items-baseline justify-center gap-1 min-w-0">
                <span className="truncate">{cpu.name}</span>
                {cpuRoundPts > 0 && (
                  <span className="text-yellow-300 text-xs shrink-0 tabular-nums">
                    +{cpuRoundPts}
                  </span>
                )}
              </span>
            </div>

            {/* Category Rows */}
            <div className="divide-y divide-emerald-900/70 px-3">
              {rows.map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-[1.35fr_1fr_1fr] py-2 items-center gap-1"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-emerald-200 font-medium truncate">
                      {row.label}
                    </span>
                    {row.isTie && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-emerald-900 text-emerald-300/90 shrink-0">
                        Tie
                      </span>
                    )}
                  </div>
                  <span className="text-center font-semibold tabular-nums text-emerald-100/80">
                    {row.humanStat}
                    {row.humanBonus && (
                      <span className="text-yellow-300 font-bold">
                        {row.humanStat ? ` (${row.humanBonus})` : row.humanBonus}
                      </span>
                    )}
                  </span>
                  <span className="text-center font-semibold tabular-nums text-emerald-100/80">
                    {row.cpuStat}
                    {row.cpuBonus && (
                      <span className="text-yellow-300 font-bold">
                        {row.cpuStat ? ` (${row.cpuBonus})` : row.cpuBonus}
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>

            {/* Clean Match Total Row */}
            <div className="border-t border-emerald-700/80 bg-emerald-950/90 px-3">
              <div className="grid grid-cols-[1.35fr_1fr_1fr] py-2.5 items-center gap-1">
                <span className="text-white font-extrabold">Total</span>
                <span
                  className={`text-center text-lg sm:text-xl font-extrabold tabular-nums ${
                    humanTotal >= cpuTotal ? "text-yellow-300" : "text-white"
                  }`}
                >
                  {humanTotal}
                </span>
                <span
                  className={`text-center text-lg sm:text-xl font-extrabold tabular-nums ${
                    cpuTotal > humanTotal ? "text-yellow-300" : "text-white"
                  }`}
                >
                  {cpuTotal}
                </span>
              </div>
            </div>
          </div>

          {match.isFinished && (
            <p className="text-xs text-center text-emerald-300/90">
              Saved automatically to Game History.
            </p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-3.5 bg-emerald-950/80 border-t border-emerald-800 space-y-2 shrink-0">
          {match.isFinished ? (
            <>
              <button
                type="button"
                onClick={onPlayAgain}
                className="w-full min-h-[44px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-emerald-950 font-bold text-base shadow-md transition-all active:scale-98 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Play Again
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onViewHistory}
                  className="min-h-[44px] rounded-xl bg-emerald-800 hover:bg-emerald-700 border border-emerald-600/80 text-white font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                >
                  View History
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="min-h-[44px] rounded-xl bg-emerald-950 hover:bg-emerald-800 border border-emerald-700/80 text-emerald-200 hover:text-white font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                >
                  Home
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={onNextRound}
              className="w-full min-h-[44px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-emerald-950 font-bold text-base shadow-md transition-all active:scale-98 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Deal Round {roundEntry.roundNumber + 1}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
