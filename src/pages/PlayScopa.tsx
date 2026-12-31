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
  getCardImage,
  useDeckStyle,
} from "../utils/cardData";
import {
  clearActiveCpuMatch,
  loadActiveCpuMatch,
  loadPlayTutorialSeen,
  saveActiveCpuMatch,
  savePlayTutorialSeen,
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
import PlayTutorialBanner from "../components/play/PlayTutorialBanner";
import CaptureChoiceModal from "../components/play/CaptureChoiceModal";
import RoundSummaryModal from "../components/play/RoundSummaryModal";
import ScopaRulesModal from "../components/ScopaRulesModal";
import WinCelebration from "../components/WinCelebration";

const CPU_THINK_DELAY_MS = 700;
const CPU_DISCARD_PREVIEW_MS = 650;
const CPU_CAPTURE_PREVIEW_MS = 1500;
const HUMAN_CAPTURE_PREVIEW_MS = 450;
const MID_ROUND_REDEAL_DELAY_MS = 550;
const NARRATION_HOLD_MS = 2400;
const ROUND_END_DELAY_MS = 1600;
const ROUND_END_SWEEP_HOLD_MS = 1350;
const ROUND_END_SWEEP_TOTAL_MS = 2600;
const CELEBRATION_BANNER_MS = 1500;
const SETTEBELLO_COIN_SHOWER_MS = 2200;

interface CelebrationBannerState {
  id: number;
  type: "scopa" | "settebello" | "both";
  scorerName: string;
  player: ScopaRole;
}

interface SweepingCardsState {
  cards: ScopaCard[];
  sweptBy: ScopaRole;
  sweptByName: string;
  hasSettebello: boolean;
}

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
  const [pendingMove, setPendingMove] = useState<{
    player: ScopaRole;
    move: ScopaMove;
  } | null>(null);
  const [isRoundSummaryVisible, setIsRoundSummaryVisible] = useState<boolean>(
    () => Boolean(match?.currentRound.isRoundOver),
  );
  const [celebrationBanner, setCelebrationBanner] =
    useState<CelebrationBannerState | null>(null);
  const [sweepingInfo, setSweepingInfo] = useState<SweepingCardsState | null>(
    null,
  );
  const [settebelloShowerId, setSettebelloShowerId] = useState<number | null>(
    null,
  );
  const [redealDelayMs, setRedealDelayMs] = useState<number | null>(null);
  const isMidRoundDealing = redealDelayMs !== null;
  const [playSeq, setPlaySeq] = useState<number>(0);
  const [expiredPlaySeq, setExpiredPlaySeq] = useState<number | null>(null);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [tutorialStage, setTutorialStage] = useState<"select" | "hud" | null>(
    () => (loadPlayTutorialSeen() ? null : "select"),
  );

  const dismissTutorial = useCallback(() => {
    setTutorialStage(null);
    savePlayTutorialSeen(true);
  }, []);

  const handleReplayTips = useCallback(() => {
    setShowRules(false);
    setSelectedCardId(null);
    savePlayTutorialSeen(false);
    setTutorialStage("select");
  }, []);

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
    if (!celebrationBanner) return;
    const timer = window.setTimeout(() => {
      setCelebrationBanner(null);
    }, CELEBRATION_BANNER_MS);
    return () => window.clearTimeout(timer);
  }, [celebrationBanner]);

  // Hold leftover end-of-round table cards visibly highlighted before sweeping them away
  useEffect(() => {
    if (!sweepingInfo) return;
    const timer = window.setTimeout(() => {
      const info = sweepingInfo;
      setSweepingInfo(null);
      playCardCapture(isMuted);
      if (info.hasSettebello) {
        playSettebelloSound(isMuted);
        if (info.sweptBy === "human") {
          setSettebelloShowerId(Date.now());
        }
        setCelebrationBanner({
          id: Date.now(),
          type: "settebello",
          scorerName: info.sweptByName,
          player: info.sweptBy,
        });
      }
    }, ROUND_END_SWEEP_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [sweepingInfo, isMuted]);

  useEffect(() => {
    if (settebelloShowerId === null) return;
    const timer = window.setTimeout(() => {
      setSettebelloShowerId(null);
    }, SETTEBELLO_COIN_SHOWER_MS);
    return () => window.clearTimeout(timer);
  }, [settebelloShowerId]);

  // Brief empty-hand pause before mid-round re-deal cards fan in with deal SFX
  useEffect(() => {
    if (redealDelayMs === null) return;
    const timer = window.setTimeout(() => {
      setRedealDelayMs(null);
      setExpiredPlaySeq(playSeq);
      playCardDeal(isMuted, 3);
    }, redealDelayMs);
    return () => window.clearTimeout(timer);
  }, [redealDelayMs, playSeq, isMuted]);

  // Expire CPU's last-play narration after a comfortable reading beat on your turn
  useEffect(() => {
    if (
      !match ||
      match.isFinished ||
      match.currentRound.isRoundOver ||
      match.currentRound.currentTurn !== "human" ||
      !match.currentRound.lastPlay ||
      pendingMove ||
      isMidRoundDealing ||
      expiredPlaySeq === playSeq
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      setExpiredPlaySeq(playSeq);
    }, NARRATION_HOLD_MS);

    return () => window.clearTimeout(timer);
  }, [match, pendingMove, isMidRoundDealing, playSeq, expiredPlaySeq]);

  // Escape key closes capture picker, deselects active hand card, or dismisses final tutorial tip
  useEffect(() => {
    if (
      showRules ||
      (!pendingCaptureOptions && !selectedCardId && tutorialStage !== "hud")
    ) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (pendingCaptureOptions) {
        setPendingCaptureOptions(null);
        setSelectedCardId(null);
      } else if (selectedCardId) {
        setSelectedCardId(null);
      } else if (tutorialStage === "hud") {
        dismissTutorial();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showRules, pendingCaptureOptions, selectedCardId, tutorialStage, dismissTutorial]);

  // Brief visual beat at the end of a round before revealing RoundSummaryModal
  useEffect(() => {
    if (!match || !match.currentRound.isRoundOver || isRoundSummaryVisible) {
      return;
    }

    const sweptCards = match.currentRound.lastPlay?.sweptTableCards ?? [];
    const sweptHasSettebello = sweptCards.some(isSettebelloCard);
    const delay =
      sweptCards.length > 0
        ? sweptHasSettebello
          ? ROUND_END_SWEEP_HOLD_MS + CELEBRATION_BANNER_MS + 100
          : ROUND_END_SWEEP_TOTAL_MS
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
      setPlaySeq((n) => n + 1);

      const capturedSettebelloInMove =
        move.captured.length > 0 &&
        (isSettebelloCard(move.card) || move.captured.some(isSettebelloCard));
      const sweptTableCards = nextRound.lastPlay?.sweptTableCards ?? [];
      const sweptSettebello = sweptTableCards.some(isSettebelloCard);

      const movePlayer = nextRound.lastPlay?.player ?? currentMatch.currentRound.currentTurn;
      const movePlayerName =
        movePlayer === "human"
          ? currentMatch.players[0].name
          : currentMatch.players[1].name;

      if (capturedSettebelloInMove && movePlayer === "human") {
        setSettebelloShowerId(Date.now());
      }

      const showedBannerNow =
        Boolean(nextRound.lastPlay?.isScopa) || capturedSettebelloInMove;

      if (nextRound.lastPlay?.isScopa) {
        const isHumanScopa = movePlayer === "human";
        setCelebrationBanner({
          id: Date.now(),
          type: capturedSettebelloInMove ? "both" : "scopa",
          scorerName: movePlayerName,
          player: movePlayer,
        });
        if (isHumanScopa) {
          playScopaSound(isMuted);
        } else {
          playCpuScopaSound(isMuted);
        }
      } else if (capturedSettebelloInMove) {
        playCardCapture(isMuted);
        playSettebelloSound(isMuted);
        setCelebrationBanner({
          id: Date.now(),
          type: "settebello",
          scorerName: movePlayerName,
          player: movePlayer,
        });
      } else if (move.captured.length > 0) {
        playCardCapture(isMuted);
      } else {
        playCardPlace(isMuted);
      }

      // If leftover table cards are swept at round end, keep them visibly glowing before clearing
      if (
        nextRound.isRoundOver &&
        sweptTableCards.length > 0 &&
        nextRound.lastPlay?.sweptBy
      ) {
        const sweeperRole = nextRound.lastPlay.sweptBy;
        setSweepingInfo({
          cards: sweptTableCards,
          sweptBy: sweeperRole,
          sweptByName:
            sweeperRole === "human"
              ? currentMatch.players[0].name
              : currentMatch.players[1].name,
          hasSettebello: sweptSettebello,
        });
      }

      // Hold a brief empty-hand beat before fresh mid-round hands fan in
      if (nextRound.stock.length < prevStockCount) {
        setRedealDelayMs(
          showedBannerNow
            ? CELEBRATION_BANNER_MS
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

  // Step 1 of CPU turn: choose move after a natural thinking pause and reveal CPU card
  useEffect(() => {
    if (
      !match ||
      match.isFinished ||
      match.currentRound.isRoundOver ||
      pendingMove ||
      celebrationBanner ||
      isMidRoundDealing ||
      showRules
    ) {
      return;
    }
    if (match.currentRound.currentTurn !== "cpu") return;

    const timer = window.setTimeout(() => {
      const cpuMove = chooseCpuMove(match.currentRound, match.cpuDifficulty);
      playCardSelect(isMuted);
      setPendingMove({ player: "cpu", move: cpuMove });
    }, CPU_THINK_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [match, pendingMove, celebrationBanner, isMidRoundDealing, showRules, isMuted]);

  // Step 2 for previewed moves (human captures & all CPU plays): hold long enough to read, then resolve
  useEffect(() => {
    if (!match || !pendingMove) return;

    const delay =
      pendingMove.player === "cpu"
        ? pendingMove.move.captured.length > 0
          ? CPU_CAPTURE_PREVIEW_MS
          : CPU_DISCARD_PREVIEW_MS
        : HUMAN_CAPTURE_PREVIEW_MS;

    const timer = window.setTimeout(() => {
      const moveToApply = pendingMove.move;
      setPendingMove(null);
      resolveMove(match, moveToApply);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [match, pendingMove, resolveMove]);

  const commitHumanMove = (move: ScopaMove) => {
    if (!match) return;
    setSelectedCardId(null);
    if (tutorialStage === "select") {
      setTutorialStage("hud");
    }
    if (move.captured.length > 0) {
      playCardPlace(isMuted);
      setPendingMove({ player: "human", move });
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
    setPendingMove(null);
    setRedealDelayMs(null);
    setCelebrationBanner(null);
    setSweepingInfo(null);
    setSettebelloShowerId(null);
    setIsRoundSummaryVisible(false);
    playCardDeal(isMuted, 4);
    persistMatch(newMatch);
  };

  const handleResumeMatch = () => {
    if (savedMatch && !savedMatch.isFinished) {
      setPendingMove(null);
      setRedealDelayMs(null);
      setCelebrationBanner(null);
      setSweepingInfo(null);
      setSettebelloShowerId(null);
      setIsRoundSummaryVisible(savedMatch.currentRound.isRoundOver);
      setMatch(savedMatch);
    }
  };

  const handleDiscardSavedMatch = () => {
    clearActiveCpuMatch();
    setSavedMatch(null);
    setMatch(null);
    setPendingMove(null);
    setRedealDelayMs(null);
    setCelebrationBanner(null);
    setSweepingInfo(null);
    setSettebelloShowerId(null);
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
    setPendingMove(null);
    setRedealDelayMs(null);
    setCelebrationBanner(null);
    setSweepingInfo(null);
    setSettebelloShowerId(null);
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
    setPendingMove(null);
    setRedealDelayMs(null);
    setCelebrationBanner(null);
    setSweepingInfo(null);
    setSettebelloShowerId(null);
    setShowRules(false);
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
    if (!pendingMove || pendingMove.move.captured.length === 0) {
      return new Set<string>();
    }
    return new Set(pendingMove.move.captured.map((c) => c.id));
  }, [pendingMove]);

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
    !pendingMove &&
    !isMidRoundDealing;

  const isDiscardSelected =
    isHumanTurn &&
    Boolean(selectedCard) &&
    selectedLegalMoves.length === 1 &&
    selectedLegalMoves[0].captured.length === 0;

  const latestCompletedRound = match.rounds[match.rounds.length - 1];
  const humanScore = latestCompletedRound?.cumulativeTotals[human.id] ?? 0;
  const cpuScore = latestCompletedRound?.cumulativeTotals[cpu.id] ?? 0;

  const handleHandCardTap = (card: ScopaCard) => {
    if (!isHumanTurn) return;

    // Starting your next turn auto-completes the final HUD tip
    if (tutorialStage === "hud") {
      dismissTutorial();
    }

    // Tapping the already-selected card deselects it
    if (selectedCardId === card.id) {
      setSelectedCardId(null);
      return;
    }

    // First tap selects the card and previews legal table targets (or table discard slot)
    playCardSelect(isMuted);
    setSelectedCardId(card.id);
  };

  const handleTableCardTap = (tableCard: ScopaCard) => {
    if (!isHumanTurn || !selectedCard) return;
    if (!highlightedTableCardIds.has(tableCard.id)) return;

    // When multiple multi-card capture groupings exist (e.g. 2+5 vs 3+4),
    // always open the choice modal so the player explicitly confirms which grouping to capture.
    const hasMultipleGroupings =
      selectedLegalMoves.length > 1 &&
      selectedLegalMoves.some((m) => m.captured.length > 1);
    if (hasMultipleGroupings) {
      setPendingCaptureOptions(selectedLegalMoves);
      return;
    }

    const matchingMoves = selectedLegalMoves.filter((m) =>
      m.captured.some((c) => c.id === tableCard.id),
    );
    if (matchingMoves.length === 1) {
      commitHumanMove(matchingMoves[0]);
    } else if (matchingMoves.length > 1) {
      setPendingCaptureOptions(matchingMoves);
    }
  };

  const handleTabletopClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isHumanTurn || !selectedCard) return;
    if (isDiscardSelected) {
      commitHumanMove(selectedLegalMoves[0]);
      return;
    }
    // Tapping empty felt outside highlighted capture targets deselects
    if (e.target === e.currentTarget) {
      setSelectedCardId(null);
    }
  };

  const newlyLandedInfo =
    round.lastPlay && round.lastPlay.captured.length === 0
      ? { id: round.lastPlay.card.id, player: round.lastPlay.player }
      : null;

  const isNarrationFresh = expiredPlaySeq !== playSeq;

  const isSettebelloNarration = (() => {
    if (pendingMove) {
      return (
        pendingMove.move.captured.length > 0 &&
        (isSettebelloCard(pendingMove.move.card) ||
          pendingMove.move.captured.some(isSettebelloCard))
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
    if (!isNarrationFresh) return false;
    return (
      round.lastPlay.captured.length > 0 &&
      (isSettebelloCard(round.lastPlay.card) ||
        round.lastPlay.captured.some(isSettebelloCard))
    );
  })();

  const narrationText = (() => {
    // Visual move preview beat (your captures and all CPU plays)
    if (pendingMove) {
      const actor = pendingMove.player === "human" ? "You" : "CPU";
      const playedLabel = formatCardLabel(
        pendingMove.move.card.suit,
        pendingMove.move.card.value,
      );
      if (pendingMove.move.captured.length > 0) {
        const capLabels = pendingMove.move.captured
          .map((c) => formatCardLabel(c.suit, c.value))
          .join(" + ");
        return `${actor}: ${playedLabel} captures ${capLabels}`;
      }
      return `${actor} plays ${playedLabel}`;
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

    // Show the most recent play until a mid-round re-deal or reading timeout clears it
    if (round.lastPlay && isNarrationFresh) {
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

    if (isHumanTurn) {
      return "Your turn";
    }

    return "";
  })();

  const isEndSweepNarration = Boolean(
    !pendingMove &&
      !selectedCard &&
      round.isRoundOver &&
      round.lastPlay?.sweptTableCards &&
      round.lastPlay.sweptTableCards.length > 0 &&
      round.lastPlay.sweptBy,
  );

  const cardBackImg = getCardBackImage(deckStyle);
  const settebelloImg = getCardImage("coins", "seven", deckStyle);
  const isCpuTurn =
    round.currentTurn === "cpu" &&
    !round.isRoundOver &&
    !match.isFinished &&
    !isMidRoundDealing;
  const visibleCpuHand = isMidRoundDealing ? [] : round.hands.cpu;
  const visibleHumanHand = isMidRoundDealing ? [] : round.hands.human;
  const displayedTableCards = sweepingInfo ? sweepingInfo.cards : round.table;
  const displayedStockCount = isMidRoundDealing
    ? round.stock.length + round.hands.human.length + round.hands.cpu.length
    : round.stock.length;

  // Always 4 cards across (5 across only if 9+ cards pile up), responsive to width & height
  const effectiveTableCount =
    displayedTableCards.length + (isDiscardSelected ? 1 : 0);
  const tableCardSizeClass =
    effectiveTableCount <= 4
      ? "basis-[calc(25%-0.45rem)] max-w-[23svh]"
      : effectiveTableCount <= 8
        ? "basis-[calc(25%-0.45rem)] max-w-[14.5svh]"
        : "basis-[calc(20%-0.45rem)] max-w-[12.5svh]";

  // Interactive first-time UI walkthrough steps (non-blocking coach-marks)
  const activeTutorialStep: 1 | 2 | 3 | null =
    !isHumanTurn || pendingCaptureOptions
      ? null
      : tutorialStage === "select"
        ? selectedCard
          ? 2
          : 1
        : tutorialStage === "hud"
          ? 3
          : null;

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] flex flex-col justify-between text-white overflow-hidden px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-3"
      style={{
        background:
          "radial-gradient(ellipse 85% 58% at 50% 46%, #057a55 0%, #065f46 52%, #022c22 100%)",
      }}
    >
      {/* 1. Top Bar: Exit | Clean Scoreboard | Mini Deck with "X left" */}
      <div className="relative w-full max-w-2xl mx-auto shrink-0 space-y-2">
        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-0 sm:gap-0.5 shrink-0">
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
              className="min-h-[40px] min-w-[32px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-emerald-200/80 hover:text-yellow-300 hover:bg-emerald-950/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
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
            <button
              type="button"
              onClick={() => setShowRules(true)}
              aria-label="View Scopa rules and scoring"
              title="Scopa Rules"
              className="min-h-[40px] min-w-[32px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-emerald-200/80 hover:text-yellow-300 hover:bg-emerald-950/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
            >
              <span
                aria-hidden="true"
                className="size-4.5 sm:size-5 rounded-full border-[1.75px] border-current flex items-center justify-center text-[11px] font-extrabold leading-none"
              >
                ?
              </span>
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

          {/* Interactive Walkthrough Step 3 (points straight up at scoreboard & deck) */}
          {activeTutorialStep === 3 && (
            <div className="absolute left-0 right-0 top-full mt-2 z-40 px-1">
              <PlayTutorialBanner
                step={3}
                message="Scores, Scope 🧹 & cards left stay up here."
                arrowDirection="up"
                actionLabel="Got it"
                isPrimaryAction
                onAction={dismissTutorial}
              />
            </div>
          )}
        </div>

        {/* CPU Hand Row (CPU label kept next to their hand, fixed height) */}
        <div className="relative z-20 flex items-center justify-center gap-2.5">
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
                pendingMove?.player === "cpu" &&
                pendingMove.move.card.id === card?.id;
              return (
                <div
                  key={card ? card.id : `cpu-empty-${slotIndex}`}
                  className={`relative w-[7.5svh] min-w-[2.75rem] max-w-[4.25rem] ${
                    isRevealingCpuCard
                      ? "z-30 animate-cpu-card-play"
                      : card
                        ? "animate-card-deal"
                        : ""
                  }`}
                  style={
                    card && !isRevealingCpuCard
                      ? { animationDelay: `${slotIndex * 60}ms` }
                      : undefined
                  }
                >
                  {card ? (
                    <PlayingCard
                      card={isRevealingCpuCard ? card : undefined}
                      deckStyle={deckStyle}
                      faceDown={!isRevealingCpuCard}
                      showRankBadge={isRevealingCpuCard}
                      className={
                        isRevealingCpuCard
                          ? "ring-2 ring-yellow-300 shadow-2xl shadow-yellow-300/45"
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
        className={`w-full max-w-2xl mx-auto flex-1 min-h-0 flex items-center justify-center py-2 ${
          isDiscardSelected ? "cursor-pointer" : ""
        }`}
        onClick={handleTabletopClick}
      >
        {(displayedTableCards.length > 0 || isDiscardSelected) && (
          <div className="relative w-full">
            {/* Interactive Walkthrough Step 2 (anchored right above table cards, pointing directly down at them) */}
            {activeTutorialStep === 2 && (
              <div
                className="absolute left-0 right-0 bottom-full mb-3 z-40 px-1"
                onClick={(e) => e.stopPropagation()}
              >
                <PlayTutorialBanner
                  step={2}
                  message={
                    isDiscardSelected
                      ? "Tap the + slot to play your card to the table."
                      : "Tap a highlighted card to capture."
                  }
                  subtext="Or tap your card again to deselect."
                  arrowDirection="down"
                  actionLabel="Skip"
                  onAction={dismissTutorial}
                />
              </div>
            )}

            <div className="w-full flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {displayedTableCards.map((card, index) => {
              const isSweepingOut = Boolean(sweepingInfo);
              const isActivelyCapturing =
                isSweepingOut || capturingTableIds.has(card.id);
              const isHumanTarget =
                !isSweepingOut && highlightedTableCardIds.has(card.id);
              const isHighlighted = isActivelyCapturing || isHumanTarget;
              const isDimmed =
                !isSweepingOut &&
                ((capturingTableIds.size > 0 && !isActivelyCapturing) ||
                  (Boolean(selectedCard) &&
                    highlightedTableCardIds.size > 0 &&
                    !isHumanTarget));
              const isNewlyLanded =
                !isSweepingOut && newlyLandedInfo?.id === card.id;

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
                    showRankBadge={isHumanTarget || isActivelyCapturing}
                    onClick={
                      isHumanTarget ? () => handleTableCardTap(card) : undefined
                    }
                  />
                </div>
              );
            })}

            {/* Card-sized dashed target slot for placing a discard onto the table */}
            {isDiscardSelected && selectedCard && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  commitHumanMove(selectedLegalMoves[0]);
                }}
                aria-label={`Place ${formatCardLabel(selectedCard.suit, selectedCard.value)} on table`}
                className={`${tableCardSizeClass} animate-fade-in block p-0 bg-transparent border-0 rounded-lg cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400`}
              >
                <div className="w-full aspect-[250/413] rounded-lg border-2 border-dashed border-yellow-400/80 bg-yellow-400/10 group-hover:bg-yellow-400/15 group-active:scale-96 shadow-lg shadow-yellow-400/10 flex items-center justify-center transition-all duration-150">
                  <span
                    aria-hidden="true"
                    className="text-2xl sm:text-3xl font-light text-yellow-300/85 group-hover:text-yellow-200 transition-colors"
                  >
                    +
                  </span>
                </div>
              </button>
            )}
            </div>
          </div>
        )}
      </div>

      {/* 3. Bottom Player Area (Narration Pill + Fixed-Height 3-Slot Hand, Dimmed When Waiting) */}
      <div className="relative w-full max-w-2xl mx-auto shrink-0 flex flex-col items-center gap-2 pb-0.5">
        {/* Quiet Narration Pill (enlarged during end-of-round final sweep so it's unmistakable) */}
        <div className="w-full max-w-lg min-h-[2.25rem] flex items-center justify-center">
          {narrationText && activeTutorialStep !== 1 && (
            <div
              aria-live="polite"
              className={`max-w-full inline-flex items-center gap-2 text-center rounded-full transition-all ${
                isEndSweepNarration
                  ? "text-base sm:text-lg font-bold px-5 py-2 bg-yellow-400/20 text-yellow-200 ring-1 ring-yellow-400/75 shadow-md"
                  : isSettebelloNarration
                    ? "text-sm sm:text-base font-semibold px-4 py-1.5 bg-yellow-400/25 text-yellow-200 ring-1 ring-yellow-400/70 shadow-xs shadow-yellow-400/20"
                    : selectedCard || pendingMove?.player === "human"
                      ? "text-sm sm:text-base font-semibold px-4 py-1.5 bg-yellow-400/20 text-yellow-200 ring-1 ring-yellow-400/50"
                      : "text-sm sm:text-base font-semibold px-4 py-1.5 bg-emerald-950/50 text-emerald-100/95"
              }`}
            >
              <span className={isEndSweepNarration ? "" : "truncate"}>
                {narrationText}
              </span>
              {isSettebelloNarration && (
                <span className="shrink-0 text-[11px] sm:text-xs font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-yellow-400 text-emerald-950">
                  ★ Settebello
                </span>
              )}
            </div>
          )}
        </div>

        {/* Your Hand (bright + subtle golden glow on your turn; clearly dimmed while waiting) */}
        <div
          className={`relative w-full max-w-md sm:max-w-lg flex items-end justify-center gap-3 sm:gap-4 pt-2 pb-1 px-2 rounded-3xl transition-all duration-200 ${
            isHumanTurn || pendingMove?.player === "human"
              ? "opacity-100 bg-yellow-400/[0.06]"
              : "opacity-45 brightness-75 saturate-75 scale-[0.98]"
          }`}
        >
          {/* Interactive Walkthrough Step 1 (anchored right above hand with zero layout shift) */}
          {activeTutorialStep === 1 && (
            <div className="absolute left-0 right-0 bottom-full mb-2.5 z-40 px-1">
              <PlayTutorialBanner
                step={1}
                message="Tap a card in your hand to select it."
                arrowDirection="down"
                actionLabel="Skip"
                onAction={dismissTutorial}
              />
            </div>
          )}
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
              pendingMove?.player === "human" &&
              pendingMove.move.card.id === card.id;
            const isDimmedByHumanCapture =
              pendingMove?.player === "human" && !isHumanCapturingCard;

            return (
              <div
                key={card.id}
                className={`relative basis-[calc(33.333%-0.5rem)] max-w-[18.5svh] ${
                  isHumanCapturingCard
                    ? "z-20 animate-human-card-play"
                    : "animate-card-deal"
                }`}
                style={
                  !isHumanCapturingCard
                    ? { animationDelay: `${slotIndex * 65}ms` }
                    : undefined
                }
              >
                <PlayingCard
                  card={card}
                  deckStyle={deckStyle}
                  selected={isSelected}
                  dimmed={isDimmedByHumanCapture}
                  disabled={!isHumanTurn}
                  showRankBadge={isSelected || isHumanCapturingCard}
                  className={
                    isHumanCapturingCard
                      ? "ring-2 ring-yellow-300 shadow-2xl shadow-yellow-300/45"
                      : ""
                  }
                  onClick={() => handleHandCardTap(card)}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Falling Gold Denari Coins when You Claim the Settebello */}
      {settebelloShowerId !== null && (
        <WinCelebration
          key={settebelloShowerId}
          variant="coins"
          zIndexClass="z-[56]"
        />
      )}

      {/* Center-Screen Scopa / Settebello Celebration Overlay */}
      {celebrationBanner && (
        <div
          key={celebrationBanner.id}
          role="status"
          aria-live="assertive"
          className="fixed inset-0 z-[58] pointer-events-none flex items-center justify-center px-4"
        >
          <div
            className={`animate-scopa-pop flex flex-col items-center gap-1.5 rounded-3xl bg-emerald-950/92 border-2 px-7 py-5 shadow-2xl backdrop-blur-xs ${
              celebrationBanner.player === "human"
                ? "border-yellow-400 shadow-yellow-400/30"
                : "border-rose-400/90 shadow-rose-500/25"
            }`}
          >
            {celebrationBanner.type === "scopa" ? (
              <span
                className="text-4xl sm:text-5xl leading-none"
                aria-hidden="true"
              >
                🧹
              </span>
            ) : (
              settebelloImg && (
                <img
                  src={settebelloImg}
                  alt="Seven of Coins (Settebello)"
                  className={`w-16 sm:w-20 aspect-[250/413] object-cover rounded-lg shadow-xl ring-2 ${
                    celebrationBanner.player === "human"
                      ? "ring-yellow-300"
                      : "ring-rose-300"
                  }`}
                />
              )
            )}
            <span
              className={`font-black tracking-wider drop-shadow-md text-center ${
                celebrationBanner.type === "both"
                  ? "text-xl sm:text-2xl"
                  : "text-2xl sm:text-3xl"
              } ${
                celebrationBanner.player === "human"
                  ? "text-yellow-300"
                  : "text-rose-300"
              }`}
            >
              {celebrationBanner.type === "both"
                ? "🧹 SCOPA & SETTEBELLO!"
                : celebrationBanner.type === "settebello"
                  ? "SETTEBELLO!"
                  : "SCOPA!"}
            </span>
            <span
              className={`text-sm sm:text-base font-bold ${
                celebrationBanner.player === "human"
                  ? "text-emerald-100"
                  : "text-rose-100/90"
              }`}
            >
              {celebrationBanner.scorerName}{" "}
              {celebrationBanner.type === "both" ? "+2 pts" : "+1 pt"}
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

      {/* Shared Scopa Rules & Scoring Reference Modal */}
      {showRules && (
        <ScopaRulesModal
          targetScore={match.settings.targetScore}
          initialTab="gameplay"
          onClose={() => setShowRules(false)}
          onReplayTips={handleReplayTips}
        />
      )}
    </div>
  );
}
