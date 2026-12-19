import type { Bubble } from "../lib/engine";
import { t } from "../lib/i18n";
import { MARKER_COLOR, MARKER_TURN_MS } from "../lib/marker";

interface Props {
  spots: Bubble[];
  ink: string;
  /** a hand (the camera) is hovering over the triangle of this card */
  isHot: (b: Bubble) => boolean;
  onPress: (b: Bubble) => void;
}

/**
 * One triangle. It is drawn pointing DOWN, hanging just above the top right corner of its card — and a wrapper that sits exactly on the
 * CENTRE of that corner's fillet turns it: a quarter turn clockwise takes it round the corner to the right side of the card, and (it
 * being a turn of everything in the wrapper) it ends up pointing LEFT. A transition does the turning, so pressing a triangle turns it
 * and pressing it again turns it back.
 *
 * While the mark is only offered the triangle has no border and no fading: it is there from the moment its card is selected, filled with
 * the colour of its card at 70%. Once the mark is on it is filled red.
 */
function Tri({ b, ink, hot, onPress }: { b: Bubble; ink: string; hot: boolean; onPress: (b: Bubble) => void }) {
  const on = !!b.marked;
  const px = b.px ?? b.x;
  const py = b.py ?? b.y;
  const ox = b.ox ?? 0;
  const oy = b.oy ?? 0;

  return (
    <div
      className="mark-orbit pointer-events-none fixed z-[45]"
      style={{
        left: px,
        top: py,
        width: 0,
        height: 0,
        transformOrigin: "0 0",
        transform: `rotate(${(b.rotation ?? 0) + (b.turned ? 90 : 0)}deg)`,
        transitionDuration: `${MARKER_TURN_MS}ms`,
        willChange: "transform",
      }}
    >
      <button
        type="button"
        data-ui
        aria-label={on ? t("Remove the mark") : t("Mark")}
        title={on ? t("Remove the mark") : t("Mark")}
        aria-pressed={on}
        onClick={(e) => { e.stopPropagation(); onPress(b); }}
        onMouseDown={(e) => e.preventDefault()}
        className={`mark-btn pointer-events-auto absolute flex items-center justify-center ${on ? "on" : ""} ${hot ? "hot" : ""}`}
        style={{
          left: ox - 22,
          top: oy - 22,
          width: 44,
          height: 44,
          padding: 0,
          border: 0,
          background: "transparent",
          color: on ? MARKER_COLOR : ink,
        }}
      >
        <svg width="16" height="14" viewBox="0 0 16 14" aria-hidden>
          {/* offered: no border — the colour of the card, at 70%. On: filled (and edged) red. */}
          <path
            d="M1.7 2h12.6L8 12z"
            fill={on ? MARKER_COLOR : b.cardColor ?? ink}
            fillOpacity={on ? 1 : 0.7}
            stroke={MARKER_COLOR}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}

/**
 * Every triangle on the board. The one that is merely OFFERED has no resting place of its own: it belongs to whichever card is selected
 * right now. A red triangle stays on the page: it only turns.
 */
export default function MarkTriangles({ spots, ink, isHot, onPress }: Props) {
  return (
    <>
      {spots.map((b) => (
        <Tri key={`mark-${b.id}`} b={b} ink={ink} hot={isHot(b)} onPress={onPress} />
      ))}
    </>
  );
}
