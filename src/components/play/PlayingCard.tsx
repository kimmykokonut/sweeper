import type { DeckStyle, ScopaCard } from "../../types";
import {
  formatCardLabel,
  getCardBackImage,
  getCardImage,
} from "../../utils/cardData";

interface PlayingCardProps {
  card?: ScopaCard;
  deckStyle: DeckStyle;
  faceDown?: boolean;
  selected?: boolean;
  highlighted?: boolean;
  dimmed?: boolean;
  disabled?: boolean;
  showRankBadge?: boolean;
  onClick?: () => void;
  className?: string;
}

export default function PlayingCard({
  card,
  deckStyle,
  faceDown = false,
  selected = false,
  highlighted = false,
  dimmed = false,
  disabled = false,
  showRankBadge = false,
  onClick,
  className = "",
}: PlayingCardProps) {
  const imgSrc = faceDown
    ? getCardBackImage(deckStyle)
    : card
      ? getCardImage(card.suit, card.value, deckStyle)
      : undefined;

  const altText = faceDown
    ? "Face-down card"
    : card
      ? formatCardLabel(card.suit, card.value)
      : "Card";

  const stateClasses = selected
    ? "-translate-y-3 z-10 ring-2 ring-yellow-400 shadow-xl shadow-yellow-400/35 scale-[1.05]"
    : highlighted
      ? "-translate-y-1.5 z-10 ring-2 ring-yellow-300 shadow-xl shadow-yellow-300/45 scale-[1.12]"
      : "ring-1 ring-black/25 shadow-md shadow-black/40";

  const opacityClass = dimmed ? "opacity-45" : "opacity-100";

  const content = (
    <div
      className={`relative w-full aspect-[250/413] rounded-lg overflow-hidden bg-emerald-950/80 transition-all duration-150 ${stateClasses} ${opacityClass} ${className}`}
    >
      {imgSrc ? (
        <img
          src={imgSrc}
          alt={altText}
          draggable={false}
          className="size-full object-cover select-none pointer-events-none"
        />
      ) : (
        <div className="size-full flex items-center justify-center bg-emerald-950 border border-yellow-400/40 text-xs font-bold text-yellow-300">
          {faceDown ? "♠" : card?.rank}
        </div>
      )}

      {!faceDown && showRankBadge && card && (
        <span
          aria-hidden="true"
          className="absolute top-1 left-1 min-w-[1.25rem] h-5 px-1 rounded-md bg-emerald-950/85 border border-yellow-400/50 text-[11px] font-extrabold text-yellow-300 flex items-center justify-center shadow-xs leading-none"
        >
          {card.rank}
        </span>
      )}
    </div>
  );

  if (!onClick) {
    return content;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={altText}
      aria-pressed={selected}
      className={`block w-full p-0 bg-transparent border-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 ${
        disabled ? "cursor-default" : "cursor-pointer active:scale-96"
      }`}
    >
      {content}
    </button>
  );
}
