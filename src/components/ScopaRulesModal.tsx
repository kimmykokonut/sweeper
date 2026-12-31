import { useEffect, useState } from "react";
import coinIcon from "../assets/denare.png";
import { getCardImage, useDeckStyle } from "../utils/cardData";

export type ScopaRulesTab = "gameplay" | "scoring";

interface ScopaRulesModalProps {
  targetScore: number;
  initialTab?: ScopaRulesTab;
  onClose: () => void;
  onReplayTips?: () => void;
}

export default function ScopaRulesModal({
  targetScore,
  initialTab = "scoring",
  onClose,
  onReplayTips,
}: ScopaRulesModalProps) {
  const [activeTab, setActiveTab] = useState<ScopaRulesTab>(initialTab);
  const [deckStyle] = useDeckStyle();

  const aceCoinsImg = getCardImage("coins", "ace", deckStyle);
  const setteBelloImg = getCardImage("coins", "seven", deckStyle);
  const jackImg = getCardImage("coins", "jack", deckStyle);
  const horseImg = getCardImage("coins", "horse", deckStyle);
  const kingImg = getCardImage("coins", "king", deckStyle);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      className="fixed inset-0 z-[55] flex items-center justify-center bg-black/75 p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xs cursor-pointer animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="relative flex max-h-[calc(100dvh-1.5rem)] sm:max-h-[90vh] w-full max-w-lg flex-col rounded-2xl bg-emerald-900 border border-emerald-700 shadow-2xl text-white overflow-hidden cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Tab Switcher */}
        <div className="px-4 sm:px-5 pt-4 pb-3 bg-emerald-950/75 border-b border-emerald-800 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h3
              id="rules-modal-title"
              className="font-bold text-lg text-white leading-tight"
            >
              Scopa Rules
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Scopa rules"
              className="min-h-[40px] min-w-[40px] -mr-1.5 flex items-center justify-center rounded-xl text-emerald-200 hover:text-white hover:bg-emerald-800/70 transition-colors cursor-pointer font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
            >
              ✕
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Scopa rules sections"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-emerald-950 border border-emerald-800/80"
          >
            {(
              [
                { id: "gameplay", label: "How to Play" },
                { id: "scoring", label: "Scoring" },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 ${
                    selected
                      ? "bg-yellow-400 text-emerald-950 shadow-xs"
                      : "text-emerald-200 hover:text-white hover:bg-emerald-900/70"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto text-xs sm:text-sm text-emerald-100 space-y-3">
          {activeTab === "gameplay" ? (
            <>
              {/* Face Card Quick Key (using active deck art) */}
              <div className="rounded-xl bg-emerald-950/75 p-3 border border-emerald-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-yellow-300">Card Values</span>
                  <span className="text-[11px] sm:text-xs text-emerald-200/90">
                    Ace = 1 • 2–7 = face value
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-0.5">
                  {[
                    { img: jackImg, label: "Jack", rank: "8" },
                    { img: horseImg, label: "Horse", rank: "9" },
                    { img: kingImg, label: "King", rank: "10" },
                  ].map((face) => (
                    <div
                      key={face.label}
                      className="flex items-center gap-2 rounded-lg bg-emerald-900/60 border border-emerald-800/80 px-2 py-1.5"
                    >
                      {face.img && (
                        <img
                          src={face.img}
                          alt=""
                          aria-hidden="true"
                          className="h-9 w-auto rounded border border-yellow-400/60 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-white leading-tight truncate">
                          {face.label}
                        </div>
                        <div className="text-yellow-300 font-extrabold text-xs leading-tight">
                          = {face.rank}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="rounded-lg bg-emerald-950/70 p-2.5 border border-emerald-800">
                  <span className="font-bold text-yellow-300">Capturing: </span>
                  Play a card matching one table card of equal value, or a group
                  of table cards whose values add up to your card.
                </div>

                <div className="rounded-lg bg-emerald-950/70 p-2.5 border border-emerald-800">
                  <span className="font-bold text-yellow-300">
                    Single-Card Rule:{" "}
                  </span>
                  If a single table card matches your card&apos;s value, you{" "}
                  <strong className="text-white">must</strong> capture that
                  single card instead of a multi-card sum.
                </div>

                <div className="rounded-lg bg-emerald-950/70 p-2.5 border border-emerald-800">
                  <span className="font-bold text-yellow-300">No Match: </span>
                  If your card can&apos;t capture anything, play it face-up onto
                  the table.
                </div>

                <div className="rounded-lg bg-emerald-950/70 p-2.5 border border-emerald-800">
                  <span className="font-bold text-yellow-300">
                    🧹 Scopa (Sweep):{" "}
                  </span>
                  Capturing every card on the table scores{" "}
                  <strong className="text-white">+1 pt</strong> (except on the
                  very last card of the round).
                </div>

                <div className="rounded-lg bg-emerald-950/70 p-2.5 border border-emerald-800">
                  <span className="font-bold text-yellow-300">
                    End of Round:{" "}
                  </span>
                  After all 40 cards are played, whoever made the last capture
                  sweeps any leftover cards on the table.
                </div>
              </div>
            </>
          ) : (
            <>
              <p>
                Each round of Scopa deals all 40 cards. At the end of the round,
                5 types of points can be scored:
              </p>

              <div className="space-y-2">
                <div className="rounded-lg bg-emerald-950/70 p-2.5 border border-emerald-800">
                  <span className="font-bold text-yellow-300">
                    🧹 Scope (Sweeps):{" "}
                  </span>
                  1 point each time a player captures all cards currently on the
                  table during play (except the final trick).
                </div>

                <div className="rounded-lg bg-emerald-950/70 p-2.5 border border-emerald-800 flex items-start gap-2">
                  <img
                    src={aceCoinsImg}
                    alt=""
                    aria-hidden="true"
                    className="h-8 w-auto rounded border border-yellow-400 shrink-0"
                  />
                  <div>
                    <span className="font-bold text-yellow-300">
                      Carte (Cards):{" "}
                    </span>
                    1 point to the player who captured the most cards (21+ in a
                    2-player game). If tied, no point is awarded.
                  </div>
                </div>

                <div className="rounded-lg bg-emerald-950/70 p-2.5 border border-emerald-800 flex items-start gap-2">
                  <img
                    src={setteBelloImg}
                    alt=""
                    aria-hidden="true"
                    className="h-8 w-auto rounded border border-yellow-400 shrink-0"
                  />
                  <div>
                    <span className="font-bold text-yellow-300">
                      Il Settebello:{" "}
                    </span>
                    1 point to the player who captured the Seven of Coins (7 di
                    Denari).
                  </div>
                </div>

                <div className="rounded-lg bg-emerald-950/70 p-2.5 border border-emerald-800 flex items-start gap-2">
                  <img
                    src={coinIcon}
                    alt=""
                    aria-hidden="true"
                    className="h-7 w-auto rounded border border-yellow-400 shrink-0"
                  />
                  <div>
                    <span className="font-bold text-yellow-300">
                      Denari (Coins):{" "}
                    </span>
                    1 point to the player who captured the most coins (6+ in a
                    2-player game). If tied, no point is awarded.
                  </div>
                </div>

                <div className="rounded-lg bg-emerald-950/70 p-2.5 border border-emerald-800">
                  <span className="font-bold text-yellow-300">
                    🏆 Primiera:{" "}
                  </span>
                  1 point to the player with the highest Primiera score (best
                  card in each suit: 7=21, 6=18, A=16, 5=15, 4=14, 3=13, 2=12,
                  Face=10).
                </div>
              </div>

              <div className="text-xs text-emerald-300 pt-1">
                <strong>Winning:</strong> The first player or team to reach or
                exceed {targetScore} points with strictly the highest score wins
                the game!
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-emerald-950/75 border-t border-emerald-800 space-y-2 shrink-0">
          {onReplayTips && activeTab === "gameplay" && (
            <button
              type="button"
              onClick={onReplayTips}
              className="w-full min-h-[40px] rounded-xl bg-emerald-800/80 hover:bg-emerald-700 border border-emerald-600/80 text-emerald-100 font-semibold text-xs sm:text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
            >
              Replay Controls Tips
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-yellow-400 py-2.5 font-bold text-emerald-950 hover:bg-yellow-300 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none shadow-md transition-colors cursor-pointer min-h-[44px]"
          >
            Got it!
          </button>
        </div>
      </div>
    </div>
  );
}
