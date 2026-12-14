// The ink cloud's shapes, the note's torn edge, the chat's box.

import type { Point } from "../scene/limb.ts";

const RIM_STEPS = 720;
const BODY_STEPS = 180;
const RIM_REACH = 0.86;
const BODY_REACH = 0.9;
// How far inside the inner ink the chat keeps.
const CHAT_REACH = 0.9;
const CHAT_MARGIN = 12;
const TEAR_STEPS = 14;
const TEAR_DEPTH = 5;

/** Where a composition puts the cloud, as the mockup set it. */
export interface CloudPlace {
  readonly centre: Point;
  readonly radii: Point;
  /** Higher powers square the oval's corners. */
  readonly power: number;
  /** The inner layer's size, as a share of the outer. */
  readonly inner: number;
  /** Small puffs joining the cloud to the body: x, y, radius. */
  readonly trail: readonly (readonly [number, number, number])[];
}

/** Where a composition puts the bottle, the cloud, and the chat. */
export interface ContactPlace {
  readonly bottle: { readonly at: Point; readonly turn: number; readonly scale: number };
  readonly cloud: CloudPlace;
  /** The chat's height and type size; its width fits the ink. */
  readonly chat: { readonly height: number; readonly type: number };
}

/** One cut-paper layer: a squared oval and its ring of puffs. */
export interface CloudShape {
  readonly body: string;
  readonly puffs: readonly { readonly centre: Point; readonly radius: number }[];
}

/** The chat's box in the scene, and its type size. */
export interface ChatBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly type: number;
}

/** Return a repeatable source of numbers from zero to one. */
function shuffler(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

/** Return one point on a squared-off oval. */
function ovalPoint([centreX, centreY]: Point, [radiusX, radiusY]: Point, power: number, angle: number): Point {
  const bend = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / power);
  return [centreX + radiusX * bend(Math.cos(angle)), centreY + radiusY * bend(Math.sin(angle))];
}

/** Return points evenly round a squared oval. */
function ovalRing(centre: Point, radii: Point, power: number, steps: number): Point[] {
  return Array.from({ length: steps }, (_, step) => ovalPoint(centre, radii, power, (step / steps) * Math.PI * 2));
}

/** Return the radii shrunk to a share. */
function shrunk(radii: Point, share: number): Point {
  return [radii[0] * share, radii[1] * share];
}

/** Return one cloud layer: a squared oval ringed with round puffs. */
export function cloudShape(centre: Point, radii: Point, power: number, seed: number): CloudShape {
  const next = shuffler(seed);
  const rim = ovalRing(centre, shrunk(radii, RIM_REACH), power, RIM_STEPS);
  const outline = ovalRing(centre, shrunk(radii, BODY_REACH), power, BODY_STEPS);
  const count = Math.round((radii[0] + radii[1]) / 34) + 5;
  const size = ((radii[0] + radii[1]) * 2.6) / count;
  const puffs = Array.from({ length: count }, (_, puffIndex) => {
    const place = rim[Math.floor(((puffIndex + next() * 0.5) / count) * RIM_STEPS) % RIM_STEPS];
    return { centre: place, radius: size * (0.42 + next() * 0.24) };
  });
  const body = `M${outline.map(([across, down]) => `${across.toFixed(1)},${down.toFixed(1)}`).join("L")}Z`;
  return { body, puffs };
}

/** Return a torn rectangle's outline, centred on zero. */
export function tornPath(width: number, height: number, seed: number): string {
  const next = shuffler(seed);
  const corners: Point[] = [
    [-width / 2, -height / 2],
    [width / 2, -height / 2],
    [width / 2, height / 2],
    [-width / 2, height / 2],
  ];
  const points = corners.flatMap(([fromX, fromY], cornerIndex) => {
    const [toX, toY] = corners[(cornerIndex + 1) % corners.length];
    return Array.from({ length: TEAR_STEPS }, (_, step) => {
      const part = step / TEAR_STEPS;
      const across = fromX + (toX - fromX) * part + (next() - 0.5) * TEAR_DEPTH;
      const down = fromY + (toY - fromY) * part + (next() - 0.5) * TEAR_DEPTH;
      return `${across.toFixed(1)},${down.toFixed(1)}`;
    });
  });
  return `M${points.join("L")}Z`;
}

/** Return the chat's box, kept inside the dark inner ink. */
export function chatBox(cloud: CloudPlace, height: number, type: number): ChatBox {
  const reachX = cloud.radii[0] * cloud.inner * CHAT_REACH;
  const reachY = cloud.radii[1] * cloud.inner * CHAT_REACH;
  const half = reachX * (1 - (height / 2 / reachY) ** cloud.power) ** (1 / cloud.power) - CHAT_MARGIN;
  return { x: cloud.centre[0] - half, y: cloud.centre[1] - height / 2, width: half * 2, height, type };
}
