interface PlayTutorialBannerProps {
  step: 1 | 2 | 3;
  message: string;
  subtext?: string;
  arrowDirection: "up" | "down";
  actionLabel: string;
  isPrimaryAction?: boolean;
  onAction: () => void;
}

export default function PlayTutorialBanner({
  step,
  message,
  subtext,
  arrowDirection,
  actionLabel,
  isPrimaryAction = false,
  onAction,
}: PlayTutorialBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="relative w-full max-w-sm mx-auto rounded-2xl bg-yellow-400 border border-yellow-200/90 px-3.5 py-2.5 shadow-xl shadow-black/45 text-emerald-950 animate-fade-in"
    >
      {arrowDirection === "up" && (
        <span
          aria-hidden="true"
          className="absolute -top-2 left-1/2 -translate-x-1/2 size-3.5 rotate-45 bg-yellow-400 border-t border-l border-yellow-200/90"
        />
      )}

      <div className="relative flex items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-950/15 text-emerald-950 text-[10px] font-extrabold uppercase tracking-wide tabular-nums">
            Hint {step}/3
          </span>
          <p className="text-xs sm:text-sm font-bold text-emerald-950 leading-snug">
            {message}
          </p>
          {subtext && (
            <p className="text-[11px] sm:text-xs font-medium text-emerald-900/85 leading-snug">
              {subtext}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onAction}
          className={`shrink-0 min-h-[34px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-950 ${
            isPrimaryAction
              ? "bg-emerald-950 hover:bg-emerald-900 text-yellow-300 shadow-xs"
              : "text-emerald-950/80 hover:text-emerald-950 hover:bg-emerald-950/10"
          }`}
        >
          {actionLabel}
        </button>
      </div>

      {arrowDirection === "down" && (
        <span
          aria-hidden="true"
          className="absolute -bottom-2 left-1/2 -translate-x-1/2 size-3.5 rotate-45 bg-yellow-400 border-b border-r border-yellow-200/90"
        />
      )}
    </div>
  );
}
