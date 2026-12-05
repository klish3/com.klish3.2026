import { clamp } from "../../../lib/scene/math";

/** World layout. One unit is one page width; the flight runs along -Z. */

/** Depth between one book's resting place and the next. */
export const GAP = 8;
export const PAGE = { w: 1, h: 1.4 } as const;
/** Paper white, for pages, page edges and loose leaves. */
export const PAPER = "#f3eee3";
/** A sheet is a touch smaller than the block of pages it lies on. */
export const SHEET = { w: 0.985, h: 1.38, segments: 28 } as const;

/** Leaves that turn. Two more sheets are the endpapers fixed to the boards. */
export const LEAVES = 5;
export const SHEET_COUNT = LEAVES + 2;
export const SPREADS = LEAVES + 1;
/** Twelve pages a book, painted into one texture. */
export const ATLAS = { cols: 4, rows: 3 } as const;

/** Height of the lowest sheet above its stack, and the gap between sheets. */
export const STACK = { base: 0.0018, gap: 0.003 } as const;

export type BuildId = "hard" | "soft" | "magazine";

export interface Build {
  /** How far the boards reach beyond the pages. */
  overhang: number;
  board: number;
  /** Thickness of the block of pages. */
  block: number;
  /** How steeply a page climbs out of the gutter. */
  flop: number;
  rough: number;
  scale: number;
}

export const BUILDS: Record<BuildId, Build> = {
  hard: {
    overhang: 0.03,
    board: 0.028,
    block: 0.14,
    flop: 0.22,
    rough: 0.88,
    scale: 1,
  },
  soft: {
    overhang: 0.003,
    board: 0.006,
    block: 0.075,
    flop: 0.32,
    rough: 0.52,
    scale: 0.94,
  },
  magazine: {
    overhang: 0.002,
    board: 0.004,
    block: 0.036,
    flop: 0.42,
    rough: 0.36,
    scale: 1.06,
  },
};

/**
 * What a book does, measured in books either side of the camera: negative
 * while it is still ahead, positive once the camera has passed its place.
 */
export const TIMELINE = {
  show: -3.8,
  hide: 1.25,
  // The next book comes in from one side as the last one leaves by the other.
  arrive: [-0.62, -0.3],
  open: [-0.5, -0.26],
  firstSpread: -0.2,
  perSpread: 0.1,
  close: [0.34, 0.56],
  leave: [0.36, 0.7],
} as const;

/** Where the flight rests before the first book. */
export const INTRO = -1;

/** Which spread a book shows at a point in its timeline; may be fractional. */
export const spreadAt = (t: number): number =>
  clamp((t - TIMELINE.firstSpread) / TIMELINE.perSpread, 0, SPREADS - 1);

/** The flight position that shows one spread of one book. */
export const stopFor = (index: number, spread: number): number =>
  index + TIMELINE.firstSpread + spread * TIMELINE.perSpread;

/** The far end of the flight: the last spread of the last book. */
export const lastStop = (count: number): number =>
  stopFor(count - 1, SPREADS - 1);

/** How far past the last spread the end of the chapter lies, in books. */
export const OUTRO_SPAN = 1;

/** The end of the chapter: the room empty, the leaves falling. */
export const outroStop = (count: number): number =>
  lastStop(count) + OUTRO_SPAN;

/** How far into the end of the chapter a position is, 0 to 1. */
export const outroAt = (position: number, count: number): number =>
  clamp((position - lastStop(count)) / OUTRO_SPAN, 0, 1);

/** Whether a position is nearer the end of the chapter than the last book. */
export const isOutro = (position: number, count: number): boolean =>
  outroAt(position, count) > 0.5;

/** Every place the flight comes to rest: the intro, each spread, the end. */
export const allStops = (count: number): number[] => {
  const stops = [INTRO];
  for (let index = 0; index < count; index++) {
    for (let spread = 0; spread < SPREADS; spread++) {
      stops.push(stopFor(index, spread));
    }
  }
  stops.push(outroStop(count));
  return stops;
};

/** The book in front of the camera, or -1 during the intro. */
export const bookAt = (position: number, count: number): number =>
  position < -0.6 ? -1 : clamp(Math.round(position), 0, count - 1);

/** One set of lighting values. The engine eases between the two. */
export interface Look {
  wallTop: string;
  wallLow: string;
  fog: string;
  key: string;
  keyPower: number;
  sky: string;
  floor: string;
  fill: number;
  /** Strength of the room's reflections on covers. */
  room: number;
  /** Light left in the shade of the window frame. */
  shade: number;
  /** How strongly the window shows on the back wall. */
  wallPattern: number;
  /** Brightness of the pool of light on the back wall. */
  glow: number;
  vignette: number;
  dim: string;
}

export const DAY: Look = {
  wallTop: "#dde3e8",
  wallLow: "#8c97a1",
  fog: "#b7c0c8",
  key: "#fff2dc",
  keyPower: 1.45,
  sky: "#dfe6ee",
  floor: "#6a6f76",
  fill: 0.26,
  room: 0.34,
  shade: 0.24,
  wallPattern: 0.2,
  glow: 0.1,
  vignette: 0.42,
  dim: "#7f8992",
};

export const NIGHT: Look = {
  wallTop: "#1b222c",
  wallLow: "#050608",
  fog: "#0a0d11",
  key: "#ffe7c4",
  keyPower: 1.5,
  sky: "#8fa2c4",
  floor: "#000000",
  fill: 0.07,
  room: 0.09,
  shade: 0.045,
  wallPattern: 0.11,
  glow: 0.045,
  vignette: 0.86,
  dim: "#040506",
};
