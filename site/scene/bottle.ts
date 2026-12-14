// The bottle sways unevenly, and rests while a visitor reaches it.

import { findPieces } from "./find.ts";

// Two slow rhythms whose periods never line up.
const SLOW_PACE = (Math.PI * 2) / 7300;
const SLOWER_PACE = (Math.PI * 2) / 11900;
const DRIFT = 3;
const BOB = 2.5;
const TILT = 3;
const SETTLE_TIME = 300;
const AT_REST = 0.01;
const REACHED = ":hover, :focus-within";

/** The bottle's piece, its clock, and how freely it sways. */
export interface Bottle {
  readonly piece: SVGGElement;
  clock: number;
  flow: number;
}

/** Find the bottle in one composition. */
export function findBottle(scene: Element): Bottle {
  return { piece: findPieces<SVGGElement>(scene, ".bottle", 1)[0], clock: 0, flow: 1 };
}

/** Sway the bottle a step, easing to rest while reached. */
export function sway(bottle: Bottle, elapsed: number): void {
  const reached = bottle.piece.matches(REACHED);
  bottle.flow += ((reached ? 0 : 1) - bottle.flow) * Math.min(elapsed / SETTLE_TIME, 1);
  if (bottle.flow < AT_REST) {
    bottle.piece.removeAttribute("transform");
    return;
  }
  bottle.clock += elapsed * bottle.flow;
  const slow = bottle.clock * SLOW_PACE;
  const slower = bottle.clock * SLOWER_PACE;
  const across = DRIFT * Math.sin(slower) * bottle.flow;
  const down = BOB * Math.sin(slow + 1.3) * bottle.flow;
  const turn = TILT * (0.6 * Math.sin(slow) + 0.4 * Math.sin(slower * 1.7 + 0.5)) * bottle.flow;
  bottle.piece.setAttribute("transform", `translate(${across.toFixed(2)} ${down.toFixed(2)}) rotate(${turn.toFixed(2)})`);
}
