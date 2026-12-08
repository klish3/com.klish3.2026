import type { ChapterId } from "../../story/chapters";

/** The plot is drawn in metres: x runs east, y runs south, z is height. */
export const SHEET = { w: 180, d: 120 } as const;

/** Heights are drawn taller than true so low buildings still read. */
export const STRETCH = 1.5;

export type MaterialId =
  | "stone"
  | "brick"
  | "timber"
  | "glass"
  | "white"
  | "slate"
  | "steel"
  | "deck";

export type WindowId = "bands" | "grid" | "door";

export interface Roof {
  /** Height of the ridge above the eaves. */
  rise: number;
  /** The axis the ridge runs along. */
  axis: "x" | "y";
}

export interface Part {
  x: number;
  y: number;
  w: number;
  d: number;
  /** Height of the part's base above the ground. */
  z?: number;
  h: number;
  material: MaterialId;
  windows?: WindowId;
  roof?: Roof;
}

export interface Section {
  id: string;
  number: string;
  title: string;
  /** What kind of building stands in for the section. */
  kind: string;
  route: string;
  blurb: string;
  /** Listed from the ground up: at height zero, later parts draw on top. */
  parts: ReadonlyArray<Part>;
  /** Where the numbered tag floats: x, y and height. */
  tag: readonly [number, number, number];
  /** For a section that is also a chapter of the story: the way back in. */
  chapter?: {
    id: ChapterId;
    /** Shown once the chapter has been finished, as in "Read". */
    mark: string;
    again: string;
  };
}

const arcadePosts: ReadonlyArray<Part> = [38, 53, 68, 83, 98, 113].map(
  (x): Part => ({
    x,
    y: 91,
    w: 1.2,
    d: 1.2,
    h: 4,
    material: "steel",
  }),
);

export const SECTIONS: ReadonlyArray<Section> = [
  {
    id: "resume",
    number: "01",
    title: "Resume",
    kind: "Office block",
    route: "/resume",
    blurb:
      "Technical Lead, Digital Claims at esure Group (Ageas UK): summary, experience, skills and education.",
    parts: [
      { x: 18, y: 24, w: 30, d: 22, h: 5, material: "stone", windows: "door" },
      {
        x: 22,
        y: 28,
        w: 18,
        d: 14,
        z: 5,
        h: 24,
        material: "glass",
        windows: "grid",
      },
    ],
    tag: [31, 35, 33],
  },
  {
    id: "journey",
    number: "02",
    title: "Journey",
    kind: "Arcade",
    route: "/walk",
    blurb:
      "Chapter two: a walk past ten sheets of work across esure, Stena Group IT, Payen and Absa.",
    chapter: { id: "journey", mark: "Walked", again: "Walk chapter two again" },
    parts: [
      { x: 34, y: 86, w: 84, d: 0.9, h: 4, material: "brick" },
      ...arcadePosts,
      { x: 33, y: 85.4, w: 86, d: 7.6, z: 4, h: 0.7, material: "white" },
    ],
    tag: [76, 89, 8.5],
  },
  {
    id: "scribbles",
    number: "03",
    title: "Scribbles",
    kind: "Library",
    route: "/scribbles",
    blurb:
      "Writing on technology, leadership and front-end engineering. Chapter one flew through these as books; here they are as a list.",
    chapter: { id: "mind", mark: "Read", again: "Read chapter one again" },
    parts: [
      {
        x: 66,
        y: 18,
        w: 34,
        d: 20,
        h: 8,
        material: "brick",
        windows: "bands",
        roof: { rise: 6, axis: "x" },
      },
      { x: 78, y: 38, w: 10, d: 5, h: 5, material: "white", windows: "door" },
    ],
    tag: [83, 28, 18],
  },
  {
    id: "vibes",
    number: "04",
    title: "Vibes",
    kind: "Studio",
    route: "/vibes",
    blurb: "Interface experiments, tools and prototypes built with AI.",
    parts: [
      { x: 118, y: 36, w: 32, d: 7, h: 0.5, material: "deck" },
      { x: 122, y: 20, w: 24, d: 16, h: 7, material: "glass", windows: "grid" },
      { x: 130, y: 22, w: 14, d: 10, z: 7, h: 5, material: "white" },
    ],
    tag: [137, 27, 16],
  },
  {
    id: "creator",
    number: "05",
    title: "Creator",
    kind: "Workshop",
    route: "/creator",
    blurb: "A tool that turns a Markdown file into a blog post component.",
    parts: [
      {
        x: 126,
        y: 56,
        w: 13,
        d: 22,
        h: 5.5,
        material: "timber",
        windows: "door",
        roof: { rise: 4, axis: "y" },
      },
      {
        x: 139,
        y: 56,
        w: 13,
        d: 22,
        h: 5.5,
        material: "timber",
        windows: "door",
        roof: { rise: 4, axis: "y" },
      },
    ],
    tag: [139, 67, 13.5],
  },
  {
    id: "timeline",
    number: "06",
    title: "Timeline",
    kind: "Terrace",
    route: "/i",
    blurb: "Roles in order, most recent first.",
    parts: [
      { x: 56, y: 56, w: 8, d: 12, h: 5, material: "slate", windows: "bands" },
      { x: 64, y: 56, w: 8, d: 12, h: 9, material: "slate", windows: "bands" },
      { x: 72, y: 56, w: 8, d: 12, h: 14, material: "slate", windows: "bands" },
      { x: 80, y: 56, w: 8, d: 12, h: 20, material: "slate", windows: "bands" },
    ],
    tag: [84, 62, 24],
  },
];

/** Trees as x, y and crown radius. */
export const TREES: ReadonlyArray<readonly [number, number, number]> = [
  [10, 10, 3.4],
  [24, 12, 2.6],
  [54, 14, 3],
  [58, 34, 2.4],
  [108, 12, 3.2],
  [112, 34, 2.6],
  [158, 14, 3.6],
  [166, 34, 2.8],
  [160, 52, 3],
  [168, 72, 3.4],
  [118, 50, 2.4],
  [104, 60, 2.8],
  [96, 74, 2.4],
  [48, 50, 2.6],
  [14, 56, 3.2],
  [10, 78, 2.8],
  [22, 84, 2.4],
  [54, 78, 3],
  [120, 80, 2.6],
  [132, 84, 2.2],
  [150, 86, 2.8],
  [170, 90, 2.4],
  [8, 36, 2.6],
  [20, 115, 2.4],
  [60, 115, 2.4],
  [100, 115, 2.4],
  [140, 115, 2.4],
  [170, 115, 2.4],
];

/** The road along the south edge, with the pavement the arcade stands on. */
export const ROAD = { y: 100, d: 10 } as const;
export const PAVEMENT = { y: 94, d: 6 } as const;

export const POND = { x: 36, y: 68, rx: 14, ry: 9 } as const;

/** Lawns as x, y, width and depth. */
export const LAWNS: ReadonlyArray<readonly [number, number, number, number]> = [
  [4, 4, 172, 46],
  [4, 52, 172, 40],
  [4, 112, 172, 6],
];

/** Footpaths as x, y, width and depth. */
export const PATHS: ReadonlyArray<readonly [number, number, number, number]> = [
  [31, 46, 3, 48],
  [81.5, 43, 3, 13],
  [81.5, 68, 3, 18],
  [137, 43, 3, 13],
  [137, 78, 3, 16],
  [4, 49.5, 172, 3],
];

/** The van that drives the road: its size and the length of its run. */
export const VAN = { w: 5, d: 2.2, h: 2, y: 103.4, from: 2, run: 171 } as const;
