/**
 * The little triangle mark of a card.
 *
 * It is drawn just above the TOP RIGHT corner of the card and turns about the CENTRE of that corner's fillet (the rounded part),
 * which is one radius in from the card's rectangular bounding corner. The radius here must stay the same as the `borderRadius`
 * of a card in CardView (20 card px).
 */

/** how far the tip of the triangle hangs above the card's edge (screen px, at every zoom) */
export const MARKER_GAP = 8;
/** half the height of the triangle: the distance from its centre to its tip */
export const MARKER_TIP = 5;
/** how long the quarter turn about the corner takes (ms) */
export const MARKER_TURN_MS = 420;
/** the colour of a mark that is on */
export const MARKER_COLOR = "#E34234";
/** a card's corner radius in card px (see CardView) */
const CARD_RADIUS = 20;

interface MarkerCard {
  /** the card's centre (world) */
  cx: number;
  cy: number;
  width: number;
  height: number;
  /** the card's own scale */
  scale: number;
  /** the card's rotation, radians */
  rotation: number;
}

interface MarkerView {
  zoom: number;
  panX: number;
  panY: number;
}

/** the marks of the cards under the front card of a deck wait in a row above the corner, one step further left for each place */
const MARK_STEP = 19;

/**
 * Where a mark's corner (its pivot) and its centre are on the screen.
 *
 *   · unturned (the mark is only offered): the centre hangs above the corner, MARKER_GAP clear of the card's edge;
 *   · turned (the mark is on): the centre is to the RIGHT of the corner, MARKER_GAP clear of the card's side — reached by a
 *     quarter turn clockwise about the pivot, so the pivot itself never moves.
 *
 * Everything is worked out from the card's own rotation, so a card that is turned takes its mark with it.
 */
export function markerGeometry(card: MarkerCard, view: MarkerView, marked: boolean, slot = 0) {
  const scale = card.scale * view.zoom;
  const radius = Math.min(CARD_RADIUS, card.width / 2, card.height / 2) * scale;
  const cos = Math.cos(card.rotation);
  const sin = Math.sin(card.rotation);
  // the fillet centre, relative to the card's centre, in screen px before the card's rotation
  const localX = (card.width / 2) * scale - radius;
  const localY = -(card.height / 2) * scale + radius;
  // … and after it
  const px = view.panX + card.cx * view.zoom + localX * cos - localY * sin;
  const py = view.panY + card.cy * view.zoom + localX * sin + localY * cos;

  // where the triangle's centre hangs, relative to the pivot, before the quarter turn
  const ox = -slot * MARK_STEP;
  const oy = -(radius + MARKER_GAP + MARKER_TIP);
  const turned = marked && slot === 0;
  // a quarter turn clockwise about the pivot takes (ox, oy) to (-oy, ox)
  const dx = turned ? -oy : ox;
  const dy = turned ? ox : oy;

  return {
    px,
    py,
    ox,
    oy,
    rotation: (card.rotation * 180) / Math.PI,
    turned,
    x: px + dx * cos - dy * sin,
    y: py + dx * sin + dy * cos,
  };
}
