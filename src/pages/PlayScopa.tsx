import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router";
import type {
  ActiveCpuMatch,
  CpuGameSetup as CpuGameSetupConfig,
  ScopaCard,
  ScopaMove,
  ScopaRole,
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
import {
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
} from "../utils/scopaSounds";
import { useToast } from "../context/ToastContext";
import CpuGameSetup from "../components/play/CpuGameSetup";
import PlayingCard from "../components/play/PlayingCard";
import CaptureChoiceModal from "../components/play/CaptureChoiceModal";
import RoundSummaryModal from "../components/play/RoundSummaryModal";

const CPU_THINK_DELAY_MS = 600;
const CPU_CAPTURE_PREVIEW_MS = 800;
const HUMAN_CAPTURE_PREVIEW_MS = 320;
const MID_ROUND_REDEAL_DELAY_MS = 450;
const ROUND_END_DELAY_MS = 1100;
const SCOPA_BANNER_MS = 1350;

function isSettebelloCard(card: ScopaCard): boolean {
  return card.suit === "coins" && card.value === "seven";
}

export default function PlayScopa() {
  const navigate = useNavigate();
  const [deckStyle] = useDeckStyle();
  const { showToast } = useToast();

  const [isMuted, setIsMuted] = useState<boolean>(() => loadSoundMuted());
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
  const [pendingCapture, setPendingCapture] = useState<{
    player: ScopaRole;
    move: ScopaMove;
  } | null>(null);
  const [isRoundSummaryVisible, setIsRoundSummaryVisible] = useState<boolean>(
    () => Boolean(match?.currentRound.isRoundOver),
  );
  const [scopaBanner, setScopaBanner] = useState<{
    id: number;
    scorerName: string;
    player: ScopaRole;
  } | null>(null);
  const [redealDelayMs, setRedealDelayMs] = useState<number | null>(null);
  const isMidRoundDealing = redealDelayMs !== null;

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      saveSoundMuted(next);
      if (!next) {
        playCardSelect(false);
      }
      return next;
    });
  };

  useEffect(() => {
    if (!scopaBanner) return;
    const timer = window.setTimeout(() => {
      setScopaBanner(null);
    }, SCOPA_BANNER_MS);
    return () => window.clearTimeout(timer);
  }, [scopaBanner]);

  // Brief empty-hand pause before mid-round re-deal cards fan in with deal SFX
  useEffect(() => {
    if (redealDelayMs === null) return;
    const timer = window.setTimeout(() => {
      setRedealDelayMs(null);
      playCardDeal(isMuted, 3);
    }, redealDelayMs);
    return () => window.clearTimeout(timer);
  }, [redealDelayMs, isMuted]);

  // Escape key closes capture picker or deselects active hand card
  useEffect(() => {
    if (!pendingCaptureOptions && !selectedCardId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (pendingCaptureOptions) {
        setPendingCaptureOptions(null);
        setSelectedCardId(null);
      } else if (selectedCardId) {
        setSelectedCardId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pendingCaptureOptions, selectedCardId]);

  // Brief visual beat at the end of a round before revealing RoundSummaryModal
  useEffect(() => {
    if (!match || !match.currentRound.isRoundOver || isRoundSummaryVisible) {
      return;
    }

    const delay = match.currentRound.lastPlay?.isScopa
      ? SCOPA_BANNER_MS
      : ROUND_END_DELAY_MS;

    const timer = window.setTimeout(() => {
      setIsRoundSummaryVisible(true);
      if (match.isFinished) {
        if (match.winnerId === match.players[0].id) {
          playMatchWinSound(isMuted);
        } else {
          playMatchLoseSound(isMuted);
        }
      } else {
        playRoundCompleteSound(isMuted);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [match, isRoundSummaryVisible, isMuted]);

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
      const prevStockCount = currentMatch.currentRound.stock.length;
      const nextRound = applyMove(currentMatch.currentRound, move);

      const claimedSettebello =
        (move.captured.length > 0 &&
          (isSettebelloCard(move.card) ||
            move.captured.some(isSettebelloCard))) ||
        Boolean(nextRound.lastPlay?.sweptTableCards?.some(isSettebelloCard));

      if (nextRound.lastPlay?.isScopa) {
        const isHumanScopa = nextRound.lastPlay.player === "human";
        const who = isHumanScopa
          ? currentMatch.players[0].name
          : currentMatch.players[1].name;
        setScopaBanner({
          id: Date.now(),
          scorerName: who,
          player: nextRound.lastPlay.player,
        });
        if (isHumanScopa) {
          playScopaSound(isMuted);
        } else {
          playCpuScopaSound(isMuted);
        }
      } else if (move.captured.length > 0) {
        playCardCapture(isMuted);
        if (claimedSettebello) {
          playSettebelloSound(isMuted);
        }
      } else {
        playCardPlace(isMuted);
        if (claimedSettebello) {
          playSettebelloSound(isMuted);
        }
      }

      // Hold a brief empty-hand beat before fresh mid-round hands fan in
      if (nextRound.stock.length < prevStockCount) {
        setRedealDelayMs(
          nextRound.lastPlay?.isScopa
            ? SCOPA_BANNER_MS
            : MID_ROUND_REDEAL_DELAY_MS,
        );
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

        setIsRoundSummaryVisible(false);
        persistMatch(updatedMatch);
        return;
      }

      persistMatch({
        ...currentMatch,
        currentRound: nextRound,
        lastRoundResult: null,
      });
    },
    [persistMatch, isMuted],
  );

  // Step 1 of CPU turn: choose move after a natural thinking pause
  useEffect(() => {
    if (
      !match ||
      match.isFinished ||
      match.currentRound.isRoundOver ||
      pendingCapture ||
      scopaBanner ||
      isMidRoundDealing
    ) {
      return;
    }
    if (match.currentRound.currentTurn !== "cpu") return;

    const timer = window.setTimeout(() => {
      const cpuMove = chooseCpuMove(match.currentRound, match.cpuDifficulty);
      if (cpuMove.captured.length > 0) {
        playCardPlace(isMuted);
        setPendingCapture({ player: "cpu", move: cpuMove });
      } else {
        resolveMove(match, cpuMove);
      }
    }, CPU_THINK_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [match, pendingCapture, scopaBanner, isMidRoundDealing, resolveMove, isMuted]);

  // Step 2 for any capture (human or CPU): show paired card flash, then resolve
  useEffect(() => {
    if (!match || !pendingCapture) return;

    const delay =
      pendingCapture.player === "cpu"
        ? CPU_CAPTURE_PREVIEW_MS
        : HUMAN_CAPTURE_PREVIEW_MS;

    const timer = window.setTimeout(() => {
      const moveToApply = pendingCapture.move;
      setPendingCapture(null);
      resolveMove(match, moveToApply);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [match, pendingCapture, resolveMove]);

  const commitHumanMove = (move: ScopaMove) => {
    if (!match) return;
    setSelectedCardId(null);
    if (move.captured.length > 0) {
      playCardPlace(isMuted);
      setPendingCapture({ player: "human", move });
    } else {
      resolveMove(match, move);
    }
  };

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
    setPendingCapture(null);
    setRedealDelayMs(null);
    setIsRoundSummaryVisible(false);
    playCardDeal(isMuted, 4);
    persistMatch(newMatch);
  };

  const handleResumeMatch = () => {
    if (savedMatch && !savedMatch.isFinished) {
      setPendingCapture(null);
      setRedealDelayMs(null);
      setIsRoundSummaryVisible(savedMatch.currentRound.isRoundOver);
      setMatch(savedMatch);
    }
  };

  const handleDiscardSavedMatch = () => {
    clearActiveCpuMatch();
    setSavedMatch(null);
    setMatch(null);
    setPendingCapture(null);
    setRedealDelayMs(null);
    setIsRoundSummaryVisible(false);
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
    setPendingCapture(null);
    setRedealDelayMs(null);
    setIsRoundSummaryVisible(false);
    playCardDeal(isMuted, 4);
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
    setPendingCapture(null);
    setRedealDelayMs(null);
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

  const capturingTableIds = useMemo(() => {
    if (!pendingCapture) return new Set<string>();
    return new Set(pendingCapture.move.captured.map((c) => c.id));
  }, [pendingCapture]);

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
    round.currentTurn === "human" &&
    !round.isRoundOver &&
    !match.isFinished &&
    !pendingCapture &&
    !isMidRoundDealing;

  const latestCompletedRound = match.rounds[match.rounds.length - 1];
  const humanScore = latestCompletedRound?.cumulativeTotals[human.id] ?? 0;
  const cpuScore = latestCompletedRound?.cumulativeTotals[cpu.id] ?? 0;

  const handleHandCardTap = (card: ScopaCard) => {
    if (!isHumanTurn) return;

    const legalMoves = getLegalMovesForCard(card, round.table);

    // If tapping a card with 2+ capture choices, select it and open picker
    if (legalMoves.length > 1) {
      playCardSelect(isMuted);
      setSelectedCardId(card.id);
      setPendingCaptureOptions(legalMoves);
      return;
    }

    // Second tap on the already-selected card confirms the single legal move
    if (selectedCardId === card.id) {
      commitHumanMove(legalMoves[0]);
      return;
    }

    // First tap selects and previews legal targets
    playCardSelect(isMuted);
    setSelectedCardId(card.id);
  };

  const handleTableCardTap = (tableCard: ScopaCard) => {
    if (!isHumanTurn || !selectedCard) return;
    if (!highlightedTableCardIds.has(tableCard.id)) return;

    const matchingMoves = selectedLegalMoves.filter((m) =>
      m.captured.some((c) => c.id === tableCard.id),
    );
    if (matchingMoves.length === 1) {
      commitHumanMove(matchingMoves[0]);
    } else if (matchingMoves.length > 1) {
      setPendingCaptureOptions(matchingMoves);
    }
  };

  const newlyLandedInfo =
    round.lastPlay && round.lastPlay.captured.length === 0
      ? { id: round.lastPlay.card.id, player: round.lastPlay.player }
      : null;

  const isSettebelloNarration = (() => {
    if (pendingCapture) {
      return (
        isSettebelloCard(pendingCapture.move.card) ||
        pendingCapture.move.captured.some(isSettebelloCard)
      );
    }
    if (selectedCard) return false;
    if (!round.lastPlay) return false;
    if (
      round.isRoundOver &&
      round.lastPlay.sweptTableCards?.some(isSettebelloCard)
    ) {
      return true;
    }
    return (
      round.lastPlay.captured.length > 0 &&
      (isSettebelloCard(round.lastPlay.card) ||
        round.lastPlay.captured.some(isSettebelloCard))
    );
  })();

  const narrationText = (() => {
    // Visual capture preview beat (either your capture or CPU's)
    if (pendingCapture) {
      const actor = pendingCapture.player === "human" ? "You" : "CPU";
      const playedLabel = formatCardLabel(
        pendingCapture.move.card.suit,
        pendingCapture.move.card.value,
      );
      const capLabels = pendingCapture.move.captured
        .map((c) => formatCardLabel(c.suit, c.value))
        .join(" + ");
      return `${actor}: ${playedLabel} captures ${capLabels}`;
    }

    // Highlighting a card previews it cleanly as you prepare to play
    if (selectedCard) {
      return `You: ${formatCardLabel(selectedCard.suit, selectedCard.value)}`;
    }

    // End-of-round final table sweep clarity
    if (
      round.isRoundOver &&
      round.lastPlay?.sweptTableCards &&
      round.lastPlay.sweptTableCards.length > 0 &&
      round.lastPlay.sweptBy
    ) {
      const sweeper = round.lastPlay.sweptBy === "human" ? "You" : "CPU";
      const count = round.lastPlay.sweptTableCards.length;
      return `Last ${count} ${count === 1 ? "card" : "cards"} swept by ${sweeper}`;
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
    round.currentTurn === "cpu" &&
    !round.isRoundOver &&
    !match.isFinished &&
    !isMidRoundDealing;
  const visibleCpuHand = isMidRoundDealing ? [] : round.hands.cpu;
  const visibleHumanHand = isMidRoundDealing ? [] : round.hands.human;
  const displayedStockCount = isMidRoundDealing
    ? round.stock.length + round.hands.human.length + round.hands.cpu.length
    : round.stock.length;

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
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={handlePauseAndBack}
              aria-label="Exit match and save progress"
              className="min-h-[40px] px-2 -ml-1 rounded-xl text-emerald-100/90 hover:text-yellow-300 hover:bg-emerald-950/40 text-sm font-semibold flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
            >
              <span aria-hidden="true">←</span>
              <span>Exit</span>
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? "Unmute card sounds" : "Mute card sounds"}
              aria-pressed={isMuted}
              title={isMuted ? "Sound Off" : "Sound On"}
              className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-xl text-emerald-200/80 hover:text-yellow-300 hover:bg-emerald-950/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
            >
              {isMuted ? (
                <svg
                  className="size-4 sm:size-4.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg
                  className="size-4 sm:size-4.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>
          </div>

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
            title={`${displayedStockCount} cards left in deck`}
            aria-label={`${displayedStockCount} cards left in deck`}
            className="relative w-9 sm:w-10 aspect-[250/413] shrink-0"
          >
            <div
              aria-hidden="true"
              className={`absolute inset-0 translate-x-[2px] translate-y-[2px] rounded-sm bg-emerald-950/80 ring-1 ring-white/15 transition-opacity ${
                displayedStockCount === 0 ? "opacity-30" : "opacity-100"
              }`}
            />
            {cardBackImg ? (
              <img
                src={cardBackImg}
                alt=""
                aria-hidden="true"
                className={`relative size-full object-cover rounded-sm ring-1 ring-white/30 shadow-md transition-opacity ${
                  displayedStockCount === 0 ? "opacity-35" : "opacity-100"
                }`}
              />
            ) : (
              <div
                className={`relative size-full rounded-sm bg-emerald-900 ring-1 ring-yellow-400/50 transition-opacity ${
                  displayedStockCount === 0 ? "opacity-35" : "opacity-100"
                }`}
              />
            )}
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex flex-col items-center px-1.5 py-0.5 rounded-md bg-emerald-950/85 shadow-xs">
                <span className="text-[11px] sm:text-xs font-extrabold text-yellow-300 leading-none tabular-nums">
                  {displayedStockCount}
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
            className={`flex items-center justify-center gap-1.5 transition-all duration-200 ${
              isCpuTurn ? "opacity-100" : "opacity-45"
            }`}
          >
            {[0, 1, 2].map((slotIndex) => {
              const card = visibleCpuHand[slotIndex];
              const isRevealingCpuCard =
                Boolean(card) &&
                pendingCapture?.player === "cpu" &&
                pendingCapture.move.card.id === card?.id;
              return (
                <div
                  key={card ? card.id : `cpu-empty-${slotIndex}`}
                  className={`w-[7.5svh] min-w-[2.75rem] max-w-[4.25rem] ${
                    card ? "animate-card-deal" : ""
                  }`}
                  style={
                    card
                      ? { animationDelay: `${slotIndex * 60}ms` }
                      : undefined
                  }
                >
                  {card ? (
                    <PlayingCard
                      card={isRevealingCpuCard ? card : undefined}
                      deckStyle={deckStyle}
                      faceDown={!isRevealingCpuCard}
                      highlighted={isRevealingCpuCard}
                      className={
                        isRevealingCpuCard
                          ? "translate-y-2 scale-115"
                          : isCpuTurn
                            ? "ring-yellow-400/70 shadow-yellow-400/15"
                            : ""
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
        {round.table.length > 0 && (
          <div className="w-full flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {round.table.map((card, index) => {
              const isActivelyCapturing = capturingTableIds.has(card.id);
              const isHumanTarget = highlightedTableCardIds.has(card.id);
              const isHighlighted = isActivelyCapturing || isHumanTarget;
              const isDimmed =
                (Boolean(pendingCapture) && !isActivelyCapturing) ||
                (Boolean(selectedCard) &&
                  highlightedTableCardIds.size > 0 &&
                  !isHumanTarget);
              const isNewlyLanded = newlyLandedInfo?.id === card.id;

              const animClass = isActivelyCapturing
                ? "animate-card-capture"
                : isNewlyLanded
                  ? newlyLandedInfo.player === "cpu"
                    ? "animate-card-land-cpu"
                    : "animate-card-land"
                  : "animate-card-deal";

              return (
                <div
                  key={card.id}
                  className={`${tableCardSizeClass} ${animClass}`}
                  style={
                    !isActivelyCapturing && !isNewlyLanded
                      ? { animationDelay: `${index * 45}ms` }
                      : undefined
                  }
                >
                  <PlayingCard
                    card={card}
                    deckStyle={deckStyle}
                    highlighted={isHighlighted}
                    dimmed={isDimmed}
                    showRankBadge={isHumanTarget}
                    onClick={
                      isHumanTarget ? () => handleTableCardTap(card) : undefined
                    }
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Bottom Player Area (Narration Pill + Fixed-Height 3-Slot Hand, Dimmed When Waiting) */}
      <div className="w-full max-w-2xl mx-auto shrink-0 flex flex-col items-center gap-2 pb-0.5">
        {/* Quiet Narration Pill (fixed height so layout never shifts when empty) */}
        <div className="w-full max-w-md min-h-[1.85rem] flex items-center justify-center">
          {narrationText && (
            <div
              aria-live="polite"
              className={`max-w-full inline-flex items-center gap-1.5 text-center text-xs sm:text-sm font-semibold rounded-full px-3.5 py-1 transition-colors ${
                isSettebelloNarration
                  ? "bg-yellow-400/25 text-yellow-200 ring-1 ring-yellow-400/70 shadow-xs shadow-yellow-400/20"
                  : selectedCard || pendingCapture?.player === "human"
                    ? "bg-yellow-400/20 text-yellow-200 ring-1 ring-yellow-400/50"
                    : "bg-emerald-950/50 text-emerald-100/95"
              }`}
            >
              <span className="truncate">{narrationText}</span>
              {isSettebelloNarration && (
                <span className="shrink-0 text-[10px] sm:text-xs font-extrabold uppercase tracking-wide px-1.5 py-0.25 rounded-full bg-yellow-400 text-emerald-950">
                  ★ Settebello
                </span>
              )}
            </div>
          )}
        </div>

        {/* Your Hand (bright + subtle golden glow on your turn; clearly dimmed while waiting) */}
        <div
          className={`relative w-full max-w-md sm:max-w-lg flex items-end justify-center gap-3 sm:gap-4 pt-2 pb-1 px-2 rounded-3xl transition-all duration-200 ${
            isHumanTurn || pendingCapture?.player === "human"
              ? "opacity-100 bg-yellow-400/[0.06]"
              : "opacity-45 brightness-75 saturate-75 scale-[0.98]"
          }`}
        >
          {[0, 1, 2].map((slotIndex) => {
            const card = visibleHumanHand[slotIndex];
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
            const isHumanCapturingCard =
              pendingCapture?.player === "human" &&
              pendingCapture.move.card.id === card.id;
            const isDimmedByHumanCapture =
              pendingCapture?.player === "human" && !isHumanCapturingCard;

            return (
              <div
                key={card.id}
                className="basis-[calc(33.333%-0.5rem)] max-w-[18.5svh] animate-card-deal"
                style={{ animationDelay: `${slotIndex * 65}ms` }}
              >
                <PlayingCard
                  card={card}
                  deckStyle={deckStyle}
                  selected={isSelected}
                  highlighted={isHumanCapturingCard}
                  dimmed={isDimmedByHumanCapture}
                  disabled={!isHumanTurn}
                  showRankBadge={isSelected}
                  className={
                    isHumanCapturingCard ? "-translate-y-7 scale-[1.08]" : ""
                  }
                  onClick={() => handleHandCardTap(card)}
                />
              </div>
            );
          })}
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
          <div
            className={`animate-scopa-pop flex flex-col items-center gap-1 rounded-3xl bg-emerald-950/90 border-2 px-8 py-5 shadow-2xl backdrop-blur-xs ${
              scopaBanner.player === "human"
                ? "border-yellow-400 shadow-yellow-400/30"
                : "border-rose-400/90 shadow-rose-500/25"
            }`}
          >
            <span className="text-4xl sm:text-5xl leading-none" aria-hidden="true">
              🧹
            </span>
            <span
              className={`text-3xl sm:text-4xl font-black tracking-wider drop-shadow-md ${
                scopaBanner.player === "human"
                  ? "text-yellow-300"
                  : "text-rose-300"
              }`}
            >
              SCOPA!
            </span>
            <span
              className={`text-sm sm:text-base font-bold ${
                scopaBanner.player === "human"
                  ? "text-emerald-100"
                  : "text-rose-100/90"
              }`}
            >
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
            commitHumanMove(chosenMove);
          }}
          onCancel={() => {
            setPendingCaptureOptions(null);
            setSelectedCardId(null);
          }}
        />
      )}

      {/* Round / Match Summary Modal (after brief end-of-round beat) */}
      {round.isRoundOver && isRoundSummaryVisible && match.lastRoundResult && (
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
