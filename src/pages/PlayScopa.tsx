import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router";
import type {
  ActiveCpuMatch,
  CpuGameSetup as CpuGameSetupConfig,
  ScopaCard,
  ScopaMove,
} from "../types";
import {
  formatCardLabel,
  getCardBackImage,
  useDeckStyle,
} from "../utils/cardData";
import {
  clearActiveCpuMatch,
  loadActiveCpuMatch,
  saveActiveCpuMatch,
} from "../utils/cpuGameStorage";
import {
  applyMove,
  dealInitialRound,
  getLegalMovesForCard,
  getOpponentRole,
  scoreRound,
} from "../utils/scopaEngine";
import { chooseCpuMove } from "../utils/scopaCpu";
import { recalculateGame, saveFinishedGame } from "../utils/scorecardHelpers";
import { useToast } from "../context/ToastContext";
import CpuGameSetup from "../components/play/CpuGameSetup";
import PlayingCard from "../components/play/PlayingCard";
import CaptureChoiceModal from "../components/play/CaptureChoiceModal";
import RoundSummaryModal from "../components/play/RoundSummaryModal";

const CPU_THINK_DELAY_MS = 850;
const SCOPA_BANNER_MS = 1350;

export default function PlayScopa() {
  const navigate = useNavigate();
  const [deckStyle] = useDeckStyle();
  const { showToast } = useToast();

  const [savedMatch, setSavedMatch] = useState<ActiveCpuMatch | null>(() =>
    loadActiveCpuMatch(),
  );
  const [match, setMatch] = useState<ActiveCpuMatch | null>(() => {
    const existing = loadActiveCpuMatch();
    return existing && !existing.isFinished ? existing : null;
  });

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [pendingCaptureOptions, setPendingCaptureOptions] = useState<
    ScopaMove[] | null
  >(null);
  const [scopaBanner, setScopaBanner] = useState<{
    id: number;
    scorerName: string;
  } | null>(null);

  useEffect(() => {
    if (!scopaBanner) return;
    const timer = window.setTimeout(() => {
      setScopaBanner(null);
    }, SCOPA_BANNER_MS);
    return () => window.clearTimeout(timer);
  }, [scopaBanner]);

  const persistMatch = useCallback((next: ActiveCpuMatch | null) => {
    setMatch(next);
    if (!next) {
      clearActiveCpuMatch();
      setSavedMatch(null);
      return;
    }

    if (next.isFinished) {
      saveFinishedGame(next);
      clearActiveCpuMatch();
      setSavedMatch(null);
    } else {
      saveActiveCpuMatch(next);
      setSavedMatch(next);
    }
  }, []);

  const resolveMove = useCallback(
    (currentMatch: ActiveCpuMatch, move: ScopaMove) => {
      const nextRound = applyMove(currentMatch.currentRound, move);

      if (nextRound.lastPlay?.isScopa) {
        const who =
          nextRound.lastPlay.player === "human"
            ? currentMatch.players[0].name
            : currentMatch.players[1].name;
        setScopaBanner({ id: Date.now(), scorerName: who });
      }

      if (nextRound.isRoundOver) {
        const roundResult = scoreRound(nextRound, {
          human: currentMatch.players[0],
          cpu: currentMatch.players[1],
        });

        const { recalculatedRounds, isFinished, winnerId } = recalculateGame(
          [...currentMatch.rounds, roundResult.roundEntry],
          currentMatch.players,
          currentMatch.settings.targetScore,
        );

        const updatedMatch: ActiveCpuMatch = {
          ...currentMatch,
          rounds: recalculatedRounds,
          isFinished,
          winnerId,
          currentRound: nextRound,
          lastRoundResult: roundResult,
        };

        persistMatch(updatedMatch);
        return;
      }

      persistMatch({
        ...currentMatch,
        currentRound: nextRound,
        lastRoundResult: null,
      });
    },
    [persistMatch],
  );

  // Trigger CPU move automatically when it's CPU's turn
  useEffect(() => {
    if (!match || match.isFinished || match.currentRound.isRoundOver) return;
    if (match.currentRound.currentTurn !== "cpu") return;

    const timer = window.setTimeout(() => {
      const cpuMove = chooseCpuMove(match.currentRound, match.cpuDifficulty);
      resolveMove(match, cpuMove);
    }, CPU_THINK_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [match, resolveMove]);

  const handleStartNewMatch = (setup: CpuGameSetupConfig) => {
    const newMatch: ActiveCpuMatch = {
      id: `cpu_${Date.now()}`,
      createdAt: Date.now(),
      source: "cpu",
      cpuDifficulty: setup.difficulty,
      players: [
        { id: "human", name: setup.playerName },
        { id: "cpu", name: "CPU" },
      ],
      settings: {
        playerCount: 2,
        targetScore: setup.targetScore,
      },
      rounds: [],
      winnerId: null,
      isFinished: false,
      currentRound: dealInitialRound({ roundNumber: 1, dealer: "cpu" }),
      lastRoundResult: null,
    };

    setSelectedCardId(null);
    setPendingCaptureOptions(null);
    persistMatch(newMatch);
  };

  const handleResumeMatch = () => {
    if (savedMatch && !savedMatch.isFinished) {
      setMatch(savedMatch);
    }
  };

  const handleDiscardSavedMatch = () => {
    clearActiveCpuMatch();
    setSavedMatch(null);
    setMatch(null);
    showToast("Unfinished CPU match discarded");
  };

  const handleNextRound = () => {
    if (!match || match.isFinished) return;
    const nextDealer = getOpponentRole(match.currentRound.dealer);
    const nextRoundNumber = match.rounds.length + 1;
    const nextRound = dealInitialRound({
      roundNumber: nextRoundNumber,
      dealer: nextDealer,
    });

    setSelectedCardId(null);
    setPendingCaptureOptions(null);
    persistMatch({
      ...match,
      currentRound: nextRound,
      lastRoundResult: null,
    });
  };

  const handlePlayAgain = () => {
    if (!match) return;
    handleStartNewMatch({
      playerName: match.players[0].name,
      targetScore: match.settings.targetScore,
      difficulty: match.cpuDifficulty,
    });
  };

  const handlePauseAndBack = () => {
    setSelectedCardId(null);
    setPendingCaptureOptions(null);
    setMatch(null);
  };

  // Compute legal moves for the currently selected human card
  const selectedCard = useMemo(() => {
    if (!match || !selectedCardId) return null;
    return (
      match.currentRound.hands.human.find((c) => c.id === selectedCardId) ??
      null
    );
  }, [match, selectedCardId]);

  const selectedLegalMoves = useMemo(() => {
    if (!match || !selectedCard) return [];
    return getLegalMovesForCard(selectedCard, match.currentRound.table);
  }, [match, selectedCard]);

  const highlightedTableCardIds = useMemo(() => {
    const ids = new Set<string>();
    for (const m of selectedLegalMoves) {
      for (const c of m.captured) {
        ids.add(c.id);
      }
    }
    return ids;
  }, [selectedLegalMoves]);

  // Show setup screen when no match is actively open
  if (!match) {
    return (
      <CpuGameSetup
        existingMatch={savedMatch}
        onResume={handleResumeMatch}
        onDiscardExisting={handleDiscardSavedMatch}
        onStartNewMatch={handleStartNewMatch}
      />
    );
  }

  const human = match.players[0];
  const cpu = match.players[1];
  const round = match.currentRound;
  const isHumanTurn =
    round.currentTurn === "human" && !round.isRoundOver && !match.isFinished;

  const latestCompletedRound = match.rounds[match.rounds.length - 1];
  const humanScore = latestCompletedRound?.cumulativeTotals[human.id] ?? 0;
  const cpuScore = latestCompletedRound?.cumulativeTotals[cpu.id] ?? 0;

  const handleHandCardTap = (card: ScopaCard) => {
    if (!isHumanTurn) return;

    const legalMoves = getLegalMovesForCard(card, round.table);

    // If tapping a card with 2+ capture choices, select it and open picker
    if (legalMoves.length > 1) {
      setSelectedCardId(card.id);
      setPendingCaptureOptions(legalMoves);
      return;
    }

    // Second tap on the already-selected card confirms the single legal move
    if (selectedCardId === card.id) {
      setSelectedCardId(null);
      resolveMove(match, legalMoves[0]);
      return;
    }

    // First tap selects and previews legal targets
    setSelectedCardId(card.id);
  };

  const handleTableCardTap = (tableCard: ScopaCard) => {
    if (!isHumanTurn || !selectedCard) return;
    if (!highlightedTableCardIds.has(tableCard.id)) return;

    const matchingMoves = selectedLegalMoves.filter((m) =>
      m.captured.some((c) => c.id === tableCard.id),
    );
    if (matchingMoves.length === 1) {
      setSelectedCardId(null);
      resolveMove(match, matchingMoves[0]);
    } else if (matchingMoves.length > 1) {
      setPendingCaptureOptions(matchingMoves);
    }
  };

  const narrationText = (() => {
    // Highlighting a card previews it cleanly as you prepare to play
    if (selectedCard) {
      return `You: ${formatCardLabel(selectedCard.suit, selectedCard.value)}`;
    }

    // Otherwise narrate the most recent play (yours OR CPU's)
    if (round.lastPlay) {
      const actor = round.lastPlay.player === "human" ? "You" : "CPU";
      const playedLabel = formatCardLabel(
        round.lastPlay.card.suit,
        round.lastPlay.card.value,
      );
      if (round.lastPlay.captured.length > 0) {
        const capLabels = round.lastPlay.captured
          .map((c) => formatCardLabel(c.suit, c.value))
          .join(" + ");
        return `${actor}: ${playedLabel} captures ${capLabels}`;
      }
      return `${actor} played ${playedLabel}`;
    }

    return "";
  })();

  const cardBackImg = getCardBackImage(deckStyle);
  const isCpuTurn =
    round.currentTurn === "cpu" && !round.isRoundOver && !match.isFinished;

  // Always 4 cards across (5 across only if 9+ cards pile up), responsive to width & height
  const tableCardSizeClass =
    round.table.length <= 4
      ? "basis-[calc(25%-0.45rem)] max-w-[23svh]"
      : round.table.length <= 8
        ? "basis-[calc(25%-0.45rem)] max-w-[14.5svh]"
        : "basis-[calc(20%-0.45rem)] max-w-[12.5svh]";

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] flex flex-col justify-between text-white overflow-hidden px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-3"
      style={{
        background:
          "radial-gradient(ellipse 85% 58% at 50% 46%, #057a55 0%, #065f46 52%, #022c22 100%)",
      }}
    >
      {/* 1. Top Bar: Exit | Clean Scoreboard | Mini Deck with "X left" */}
      <div className="w-full max-w-2xl mx-auto shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handlePauseAndBack}
            aria-label="Exit match and save progress"
            className="min-h-[40px] px-2 -ml-1 rounded-xl text-emerald-100/90 hover:text-yellow-300 hover:bg-emerald-950/40 text-sm font-semibold flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 shrink-0"
          >
            <span aria-hidden="true">←</span>
            <span>Exit</span>
          </button>

          {/* Clean Match Scoreboard with Scope Counts Under Each Player */}
          <div className="flex flex-col items-center min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3.5 px-3.5 py-1 rounded-2xl bg-emerald-950/55">
              <div className="flex flex-col items-end min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`text-xs sm:text-sm font-bold truncate max-w-[4.5rem] sm:max-w-[7rem] transition-colors ${
                      isHumanTurn ? "text-yellow-300" : "text-emerald-200/75"
                    }`}
                  >
                    {human.name}
                  </span>
                  <span className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                    {humanScore}
                  </span>
                </div>
                {round.scope.human > 0 && (
                  <span className="text-[11px] font-bold text-yellow-300 leading-none mt-0.5">
                    🧹 {round.scope.human}
                  </span>
                )}
              </div>

              <span
                className="h-5 w-px bg-emerald-600/60 self-center"
                aria-hidden="true"
              />

              <div className="flex flex-col items-start">
                <div className="flex items-center gap-1.5">
                  <span className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                    {cpuScore}
                  </span>
                  <span
                    className={`text-xs sm:text-sm font-bold transition-colors ${
                      isCpuTurn ? "text-yellow-300" : "text-emerald-200/75"
                    }`}
                  >
                    CPU
                  </span>
                </div>
                {round.scope.cpu > 0 && (
                  <span className="text-[11px] font-bold text-yellow-300 leading-none mt-0.5">
                    🧹 {round.scope.cpu}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Mini Deck Card-Back with Count + "left" Overlaid on Top */}
          <div
            title={`${round.stock.length} cards left in deck`}
            aria-label={`${round.stock.length} cards left in deck`}
            className="relative w-9 sm:w-10 aspect-[250/413] shrink-0"
          >
            <div
              aria-hidden="true"
              className={`absolute inset-0 translate-x-[2px] translate-y-[2px] rounded-sm bg-emerald-950/80 ring-1 ring-white/15 transition-opacity ${
                round.stock.length === 0 ? "opacity-30" : "opacity-100"
              }`}
            />
            {cardBackImg ? (
              <img
                src={cardBackImg}
                alt=""
                aria-hidden="true"
                className={`relative size-full object-cover rounded-sm ring-1 ring-white/30 shadow-md transition-opacity ${
                  round.stock.length === 0 ? "opacity-35" : "opacity-100"
                }`}
              />
            ) : (
              <div
                className={`relative size-full rounded-sm bg-emerald-900 ring-1 ring-yellow-400/50 transition-opacity ${
                  round.stock.length === 0 ? "opacity-35" : "opacity-100"
                }`}
              />
            )}
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex flex-col items-center px-1.5 py-0.5 rounded-md bg-emerald-950/85 shadow-xs">
                <span className="text-[11px] sm:text-xs font-extrabold text-yellow-300 leading-none tabular-nums">
                  {round.stock.length}
                </span>
                <span className="text-[8px] sm:text-[9px] font-semibold text-emerald-200/90 leading-tight">
                  left
                </span>
              </span>
            </span>
          </div>
        </div>

        {/* CPU Hand Row (CPU label kept next to their hand, fixed height) */}
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs">
            <span
              className={`size-2 rounded-full transition-colors ${
                isCpuTurn ? "bg-yellow-400 animate-pulse" : "bg-emerald-700"
              }`}
              aria-hidden="true"
            />
            <span
              className={`font-bold transition-colors ${
                isCpuTurn ? "text-yellow-300" : "text-emerald-200/75"
              }`}
            >
              CPU
            </span>
          </div>

          <div
            className={`flex items-center justify-center gap-1.5 transition-opacity duration-200 ${
              isCpuTurn ? "opacity-100" : "opacity-65"
            }`}
          >
            {[0, 1, 2].map((slotIndex) => {
              const card = round.hands.cpu[slotIndex];
              return (
                <div
                  key={card ? card.id : `cpu-empty-${slotIndex}`}
                  className="w-[4.5svh] min-w-[1.85rem] max-w-[2.6rem]"
                >
                  {card ? (
                    <PlayingCard
                      deckStyle={deckStyle}
                      faceDown
                      className={
                        isCpuTurn ? "ring-yellow-400/70 shadow-yellow-400/15" : ""
                      }
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="w-full aspect-[250/413] rounded-lg border border-dashed border-emerald-400/15"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Center Tabletop (Always 4 Cards Across, Responsive Width) */}
      <div
        className="w-full max-w-2xl mx-auto flex-1 min-h-0 flex items-center justify-center py-2"
        onClick={(e) => {
          if (e.target === e.currentTarget && selectedCardId) {
            setSelectedCardId(null);
          }
        }}
      >
        {round.table.length === 0 ? (
          <p className="text-sm font-semibold text-emerald-200/60 tracking-wide">
            Table is clear
          </p>
        ) : (
          <div className="w-full flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {round.table.map((card) => {
              const isHighlighted = highlightedTableCardIds.has(card.id);
              const isDimmed =
                Boolean(selectedCard) &&
                highlightedTableCardIds.size > 0 &&
                !isHighlighted;
              return (
                <div key={card.id} className={tableCardSizeClass}>
                  <PlayingCard
                    card={card}
                    deckStyle={deckStyle}
                    highlighted={isHighlighted}
                    dimmed={isDimmed}
                    showRankBadge={isHighlighted}
                    onClick={
                      isHighlighted ? () => handleTableCardTap(card) : undefined
                    }
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Bottom Player Area (Narration Pill + Fixed-Height 3-Slot Hand) */}
      <div className="w-full max-w-2xl mx-auto shrink-0 flex flex-col items-center gap-2">
        {/* Quiet Narration Pill (fixed height so layout never shifts when empty) */}
        <div className="w-full max-w-md min-h-[1.85rem] flex items-center justify-center">
          {narrationText && (
            <p
              aria-live="polite"
              className={`max-w-full text-center text-xs sm:text-sm font-semibold rounded-full px-3.5 py-1 truncate transition-colors ${
                selectedCard
                  ? "bg-yellow-400/20 text-yellow-200 ring-1 ring-yellow-400/50"
                  : "bg-emerald-950/50 text-emerald-100/95"
              }`}
            >
              {narrationText}
            </p>
          )}
        </div>

        {/* Your Hand (always reserves 3-card height with subtle placeholder slots when empty) */}
        <div
          className={`w-full max-w-md sm:max-w-lg flex items-end justify-center gap-3 sm:gap-4 pt-1 transition-opacity duration-200 ${
            isHumanTurn ? "opacity-100" : "opacity-75"
          }`}
        >
          {[0, 1, 2].map((slotIndex) => {
            const card = round.hands.human[slotIndex];
            if (!card) {
              return (
                <div
                  key={`human-empty-${slotIndex}`}
                  aria-hidden="true"
                  className="basis-[calc(33.333%-0.5rem)] max-w-[18.5svh]"
                >
                  <div className="w-full aspect-[250/413] rounded-lg border border-dashed border-emerald-400/20 bg-emerald-950/20" />
                </div>
              );
            }

            const isSelected = selectedCardId === card.id;
            return (
              <div
                key={card.id}
                className="basis-[calc(33.333%-0.5rem)] max-w-[18.5svh]"
              >
                <PlayingCard
                  card={card}
                  deckStyle={deckStyle}
                  selected={isSelected}
                  disabled={!isHumanTurn}
                  showRankBadge={isSelected}
                  onClick={() => handleHandCardTap(card)}
                />
              </div>
            );
          })}
        </div>

        {/* Minimal Player Footer (active indicator + your name) */}
        <div className="flex items-center justify-center gap-1.5 text-xs pt-0.5">
          <span
            className={`size-2 rounded-full transition-colors ${
              isHumanTurn ? "bg-yellow-400" : "bg-emerald-700"
            }`}
            aria-hidden="true"
          />
          <span
            className={`font-bold transition-colors ${
              isHumanTurn ? "text-yellow-300" : "text-emerald-200/75"
            }`}
          >
            {human.name}
          </span>
        </div>
      </div>

      {/* Center-Screen Scopa Celebration Overlay */}
      {scopaBanner && (
        <div
          key={scopaBanner.id}
          role="status"
          aria-live="assertive"
          className="fixed inset-0 z-[58] pointer-events-none flex items-center justify-center px-4"
        >
          <div className="animate-scopa-pop flex flex-col items-center gap-1 rounded-3xl bg-emerald-950/90 border-2 border-yellow-400 px-8 py-5 shadow-2xl shadow-yellow-400/30 backdrop-blur-xs">
            <span className="text-4xl sm:text-5xl leading-none" aria-hidden="true">
              🧹
            </span>
            <span className="text-3xl sm:text-4xl font-black tracking-wider text-yellow-300 drop-shadow-md">
              SCOPA!
            </span>
            <span className="text-sm sm:text-base font-bold text-emerald-100">
              {scopaBanner.scorerName} +1 pt
            </span>
          </div>
        </div>
      )}

      {/* Multi-Capture Picker Modal */}
      {selectedCard && pendingCaptureOptions && (
        <CaptureChoiceModal
          playedCard={selectedCard}
          options={pendingCaptureOptions}
          deckStyle={deckStyle}
          onSelect={(chosenMove) => {
            setPendingCaptureOptions(null);
            setSelectedCardId(null);
            resolveMove(match, chosenMove);
          }}
          onCancel={() => {
            setPendingCaptureOptions(null);
            setSelectedCardId(null);
          }}
        />
      )}

      {/* Round / Match Summary Modal */}
      {round.isRoundOver && match.lastRoundResult && (
        <RoundSummaryModal
          match={match}
          roundResult={match.lastRoundResult}
          onNextRound={handleNextRound}
          onPlayAgain={handlePlayAgain}
          onViewHistory={() => navigate("/history", { state: { tab: "cpu" } })}
          onExit={() => {
            setMatch(null);
            navigate("/");
          }}
        />
      )}
    </div>
  );
}
