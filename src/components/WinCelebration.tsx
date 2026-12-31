import type { CSSProperties } from "react";

interface CelebrationPiece {
  type: "confetti" | "coin";
  left: string;
  color?: string;
  delay: string;
  duration: string;
  drift: string;
  size: string;
}

// Italian flag tricolor confetti (Verde #00a651, Bianco #ffffff, Rosso #ce2b37) + Gold Denari coins
const WIN_PIECES: CelebrationPiece[] = [
  { type: "confetti", left: "5%", color: "bg-[#00a651]", delay: "0s", duration: "2.4s", drift: "18px", size: "w-2 h-3.5" },
  { type: "coin", left: "11%", delay: "0.14s", duration: "2.7s", drift: "-18px", size: "size-5 sm:size-6" },
  { type: "confetti", left: "16%", color: "bg-white", delay: "0.06s", duration: "2.3s", drift: "24px", size: "w-2 h-3" },
  { type: "confetti", left: "22%", color: "bg-[#ce2b37]", delay: "0.24s", duration: "2.6s", drift: "-20px", size: "w-2.5 h-3.5" },
  { type: "coin", left: "28%", delay: "0.04s", duration: "2.5s", drift: "22px", size: "size-4.5 sm:size-5" },
  { type: "confetti", left: "34%", color: "bg-[#00a651]", delay: "0.18s", duration: "2.7s", drift: "-22px", size: "w-2 h-3.5" },
  { type: "confetti", left: "40%", color: "bg-white", delay: "0.1s", duration: "2.4s", drift: "16px", size: "w-2.5 h-3" },
  { type: "coin", left: "46%", delay: "0.28s", duration: "2.8s", drift: "-16px", size: "size-5 sm:size-6" },
  { type: "confetti", left: "52%", color: "bg-[#ce2b37]", delay: "0.02s", duration: "2.5s", drift: "20px", size: "w-2 h-3.5" },
  { type: "confetti", left: "58%", color: "bg-[#00a651]", delay: "0.2s", duration: "2.6s", drift: "-24px", size: "w-2.5 h-3" },
  { type: "coin", left: "64%", delay: "0.09s", duration: "2.4s", drift: "18px", size: "size-4.5 sm:size-5" },
  { type: "confetti", left: "70%", color: "bg-white", delay: "0.26s", duration: "2.7s", drift: "-20px", size: "w-2 h-3.5" },
  { type: "confetti", left: "76%", color: "bg-[#ce2b37]", delay: "0.05s", duration: "2.3s", drift: "24px", size: "w-2.5 h-3" },
  { type: "coin", left: "82%", delay: "0.22s", duration: "2.6s", drift: "-18px", size: "size-5 sm:size-6" },
  { type: "confetti", left: "88%", color: "bg-[#00a651]", delay: "0.12s", duration: "2.5s", drift: "16px", size: "w-2 h-3.5" },
  { type: "confetti", left: "94%", color: "bg-[#ce2b37]", delay: "0.16s", duration: "2.7s", drift: "-14px", size: "w-2.5 h-3" },
  // Second subtle wave for a fuller finish
  { type: "confetti", left: "14%", color: "bg-[#ce2b37]", delay: "0.42s", duration: "2.6s", drift: "20px", size: "w-2 h-3" },
  { type: "coin", left: "36%", delay: "0.38s", duration: "2.6s", drift: "-18px", size: "size-4.5 sm:size-5" },
  { type: "confetti", left: "48%", color: "bg-[#00a651]", delay: "0.35s", duration: "2.5s", drift: "18px", size: "w-2.5 h-3" },
  { type: "confetti", left: "62%", color: "bg-white", delay: "0.44s", duration: "2.4s", drift: "-20px", size: "w-2 h-3" },
  { type: "coin", left: "74%", delay: "0.4s", duration: "2.7s", drift: "16px", size: "size-5 sm:size-5.5" },
  { type: "confetti", left: "85%", color: "bg-white", delay: "0.48s", duration: "2.5s", drift: "-22px", size: "w-2 h-3.5" },
];

// Compact gold Denari coin shower (e.g. when claiming the Settebello)
const COIN_SHOWER_PIECES: CelebrationPiece[] = [
  { type: "coin", left: "10%", delay: "0s", duration: "1.7s", drift: "16px", size: "size-5 sm:size-6" },
  { type: "coin", left: "21%", delay: "0.12s", duration: "1.85s", drift: "-18px", size: "size-4.5 sm:size-5" },
  { type: "coin", left: "33%", delay: "0.04s", duration: "1.65s", drift: "20px", size: "size-5.5 sm:size-6" },
  { type: "coin", left: "45%", delay: "0.18s", duration: "1.9s", drift: "-14px", size: "size-5 sm:size-5.5" },
  { type: "coin", left: "56%", delay: "0.06s", duration: "1.75s", drift: "18px", size: "size-4.5 sm:size-5" },
  { type: "coin", left: "68%", delay: "0.15s", duration: "1.8s", drift: "-20px", size: "size-5.5 sm:size-6" },
  { type: "coin", left: "79%", delay: "0.02s", duration: "1.7s", drift: "14px", size: "size-5 sm:size-5.5" },
  { type: "coin", left: "90%", delay: "0.1s", duration: "1.85s", drift: "-16px", size: "size-4.5 sm:size-5" },
  { type: "coin", left: "28%", delay: "0.26s", duration: "1.8s", drift: "14px", size: "size-5 sm:size-5.5" },
  { type: "coin", left: "62%", delay: "0.24s", duration: "1.85s", drift: "-16px", size: "size-5 sm:size-5.5" },
];

interface WinCelebrationProps {
  variant?: "win" | "coins";
  zIndexClass?: string;
}

export default function WinCelebration({
  variant = "win",
  zIndexClass = "z-10",
}: WinCelebrationProps) {
  const pieces = variant === "coins" ? COIN_SHOWER_PIECES : WIN_PIECES;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 pointer-events-none overflow-hidden ${zIndexClass}`}
    >
      {pieces.map((piece, idx) =>
        piece.type === "coin" ? (
          <span
            key={idx}
            className={`absolute top-0 ${piece.size} rounded-full ring-1 ring-amber-200/90 shadow-md flex items-center justify-center animate-coin-fall`}
            style={
              {
                left: piece.left,
                background:
                  "radial-gradient(circle at 32% 30%, #fef9c3 0%, #facc15 48%, #b45309 100%)",
                "--confetti-delay": piece.delay,
                "--confetti-duration": piece.duration,
                "--confetti-drift": piece.drift,
              } as CSSProperties
            }
          >
            <svg
              viewBox="0 0 24 24"
              className="size-3/5 text-amber-800/80"
              fill="currentColor"
            >
              <path d="M12 2l2.2 5.4L20 9.2l-4.4 3.8 1.4 5.8L12 15.8 7 18.8l1.4-5.8L4 9.2l5.8-1.8L12 2z" />
            </svg>
          </span>
        ) : (
          <span
            key={idx}
            className={`absolute top-0 ${piece.size} ${piece.color} rounded-xs shadow-xs animate-confetti`}
            style={
              {
                left: piece.left,
                "--confetti-delay": piece.delay,
                "--confetti-duration": piece.duration,
                "--confetti-drift": piece.drift,
              } as CSSProperties
            }
          />
        ),
      )}
    </div>
  );
}
