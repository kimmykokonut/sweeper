import { useEffect } from "react";
import type { DeckStyle, ScopaCard, ScopaMove } from "../../types";
import { formatCardLabel } from "../../utils/cardData";
import PlayingCard from "./PlayingCard";

interface CaptureChoiceModalProps {
  playedCard: ScopaCard;
  options: ScopaMove[];
  deckStyle: DeckStyle;
  onSelect: (move: ScopaMove) => void;
  onCancel: () => void;
}

export default function CaptureChoiceModal({
  playedCard,
  options,
  deckStyle,
  onSelect,
  onCancel,
}: CaptureChoiceModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="capture-choice-title"
      className="fixed inset-0 z-[55] bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in cursor-pointer"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-emerald-900 border border-emerald-700 shadow-2xl text-white overflow-hidden cursor-default flex flex-col max-h-[calc(100dvh-2rem)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-emerald-950/85 border-b border-emerald-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 shrink-0">
              <PlayingCard card={playedCard} deckStyle={deckStyle} />
            </div>
            <div className="min-w-0">
              <h2
                id="capture-choice-title"
                className="text-base sm:text-lg font-bold text-white leading-tight"
              >
                Choose Capture
              </h2>
              <p className="text-xs text-emerald-300/90 truncate">
                Playing {formatCardLabel(playedCard.suit, playedCard.value)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel capture selection"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-emerald-200 hover:text-white hover:bg-emerald-800/70 transition-colors cursor-pointer font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
          >
            ✕
          </button>
        </div>

        <div className="p-3 overflow-y-auto">
          <div className="grid grid-cols-2 gap-2.5">
            {options.map((move, idx) => {
              const label = move.captured
                .map((c) => formatCardLabel(c.suit, c.value))
                .join(" + ");
              const cardWidthClass =
                move.captured.length === 1
                  ? "w-16 sm:w-20"
                  : move.captured.length === 2
                    ? "w-12 sm:w-14"
                    : "w-10 sm:w-11";
              return (
                <button
                  key={`${move.card.id}-${idx}`}
                  type="button"
                  onClick={() => onSelect(move)}
                  aria-label={`Capture ${label}`}
                  className="p-2.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-800/90 border border-emerald-700/80 hover:border-yellow-400/80 flex flex-col items-center justify-between gap-2.5 transition-all cursor-pointer active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                >
                  <div className="flex-1 flex items-center justify-center gap-1.5 flex-wrap py-1">
                    {move.captured.map((c) => (
                      <div key={c.id} className={`${cardWidthClass} shrink-0`}>
                        <PlayingCard
                          card={c}
                          deckStyle={deckStyle}
                        />
                      </div>
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-yellow-200/95 leading-snug text-center">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
