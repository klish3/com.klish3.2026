import { STRETCH, type Part } from "./site";

export interface Point {
  x: number;
  y: number;
}

/** Brightness of each face direction, as a multiplier on its colour. */
export interface FaceLight {
  top: number;
  north: number;
  east: number;
  south: number;
  west: number;
}

export interface Sun {
  /** How far a shadow reaches along the ground per metre of height. */
  reach: Point;
  light: FaceLight;
}

export const FIRST_HOUR = 6;
export const LAST_HOUR = 20;

const RAD = Math.PI / 180;
/** Longest shadow allowed, in metres per metre of height. */
const MAX_REACH = 3.2;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * A simple sun path: it rises in the east, passes through the south and sets
 * in the west. Azimuth is measured clockwise from north.
 */
export const sunAt = (hour: number, night: boolean): Sun => {
  const t = Math.min(
    1,
    Math.max(0, (hour - FIRST_HOUR) / (LAST_HOUR - FIRST_HOUR)),
  );
  const azimuth = (80 + 200 * t) * RAD;
  const altitude = Math.max(7, 58 * Math.sin(Math.PI * t)) * RAD;
  const length = Math.min(MAX_REACH, 1 / Math.tan(altitude));

  // The direction towards the sun, on the ground.
  const east = Math.sin(azimuth);
  const south = -Math.cos(azimuth);
  const flat = Math.cos(altitude);

  // By night the range is narrow and dim, as if lit by the sky alone.
  const lo = night ? 0.74 : 0.66;
  const hi = night ? 0.94 : 1.08;
  const wall = (facing: number): number =>
    mix(lo, hi, Math.max(0, facing * flat));

  return {
    reach: { x: -east * length, y: -south * length },
    light: {
      top: mix(night ? 0.86 : 0.88, night ? 1 : 1.07, Math.sin(altitude)),
      north: wall(-south),
      east: wall(east),
      south: wall(south),
      west: wall(-east),
    },
  };
};

const cross = (o: Point, a: Point, b: Point): number =>
  (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Convex hull by the monotone chain method. */
export const hull = (points: ReadonlyArray<Point>): Point[] => {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;
  const build = (list: ReadonlyArray<Point>): Point[] => {
    const chain: Point[] = [];
    for (const point of list) {
      while (
        chain.length >= 2 &&
        cross(chain[chain.length - 2], chain[chain.length - 1], point) <= 0
      ) {
        chain.pop();
      }
      chain.push(point);
    }
    chain.pop();
    return chain;
  };
  return [...build(sorted), ...build([...sorted].reverse())];
};

/**
 * The shadow a box casts on the ground: its footprint slid along the sun's
 * reach by the height of its base and again by the height of its top.
 */
export const partShadow = (part: Part, sun: Sun): Point[] => {
  const base = (part.z ?? 0) * STRETCH;
  const top =
    base + (part.h + (part.roof ? part.roof.rise * 0.6 : 0)) * STRETCH;
  const corners: Point[] = [
    { x: part.x, y: part.y },
    { x: part.x + part.w, y: part.y },
    { x: part.x + part.w, y: part.y + part.d },
    { x: part.x, y: part.y + part.d },
  ];
  return hull(
    [base, top].flatMap((height) =>
      corners.map((corner) => ({
        x: corner.x + sun.reach.x * height,
        y: corner.y + sun.reach.y * height,
      })),
    ),
  );
};

export const toPoints = (points: ReadonlyArray<Point>): string =>
  points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");

export const formatHour = (hour: number): string => {
  const whole = Math.floor(hour);
  const minutes = Math.round((hour - whole) * 60);
  return `${String(whole).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
};
