import type { CSSProperties } from "react";
import type { FaceLight } from "./geometry";
import type { MaterialId, WindowId } from "./site";

/** Inline styles that may also set custom properties. */
export type Vars = CSSProperties & Record<`--${string}`, string | number>;

export const css = (vars: Vars): CSSProperties => vars;

interface Surface {
  wall: string;
  top: string;
}

interface Palette {
  paper: string;
  sheet: string;
  ink: string;
  mute: string;
  line: string;
  grid: string;
  edge: string;
  accent: string;
  wash: string;
  shadow: string;
  treeShadow: string;
  window: string;
  lawn: string;
  road: string;
  pavement: string;
  path: string;
  water: string;
  crown: string;
  crownShade: string;
  trunk: string;
  van: string;
  materials: Record<MaterialId, Surface>;
}

const LIGHT: Palette = {
  paper: "#e6e3db",
  sheet: "#f3f0e8",
  ink: "#22231f",
  mute: "rgb(34 35 31 / 0.58)",
  line: "rgb(34 35 31 / 0.16)",
  grid: "rgb(34 35 31 / 0.07)",
  edge: "rgb(34 35 31 / 0.5)",
  accent: "#2f55e6",
  wash: "rgb(47 85 230 / 0.34)",
  shadow: "rgb(34 35 31 / 0.2)",
  treeShadow: "rgb(40 52 30 / 0.16)",
  window: "rgb(38 56 74 / 0.62)",
  lawn: "#d3dabd",
  road: "#c8c4ba",
  pavement: "#dfdbd0",
  path: "#e8e3d8",
  water: "#b7d2dc",
  crown: "#86a068",
  crownShade: "#5f7a48",
  trunk: "#6b5846",
  van: "#d9d5cc",
  materials: {
    stone: { wall: "#d6d1c5", top: "#e3ded3" },
    brick: { wall: "#b9785a", top: "#77726d" },
    timber: { wall: "#bb8d5c", top: "#806248" },
    glass: { wall: "#a3bcc8", top: "#d8dbd6" },
    white: { wall: "#eeece6", top: "#f8f6f1" },
    slate: { wall: "#70757c", top: "#8a8f96" },
    steel: { wall: "#8d9399", top: "#a6abb0" },
    deck: { wall: "#a98765", top: "#c4a27e" },
  },
};

const DARK: Palette = {
  paper: "#111210",
  sheet: "#1a1c19",
  ink: "#e9e6df",
  mute: "rgb(233 230 223 / 0.6)",
  line: "rgb(233 230 223 / 0.16)",
  grid: "rgb(233 230 223 / 0.06)",
  edge: "rgb(233 230 223 / 0.34)",
  accent: "#8aa4ff",
  wash: "rgb(138 164 255 / 0.36)",
  shadow: "rgb(0 0 0 / 0.42)",
  treeShadow: "rgb(0 0 0 / 0.3)",
  window: "#ffd58a",
  lawn: "#222b1c",
  road: "#272826",
  pavement: "#30312d",
  path: "#35352f",
  water: "#1c3440",
  crown: "#3f5634",
  crownShade: "#2a3b23",
  trunk: "#3a3027",
  van: "#55564f",
  materials: {
    stone: { wall: "#4b4b46", top: "#5b5b55" },
    brick: { wall: "#603d2e", top: "#3b3937" },
    timber: { wall: "#614730", top: "#413226" },
    glass: { wall: "#2c414d", top: "#454a4c" },
    white: { wall: "#6b6a65", top: "#7b7a74" },
    slate: { wall: "#2f3338", top: "#3c4046" },
    steel: { wall: "#4b4f53", top: "#5b5f63" },
    deck: { wall: "#554430", top: "#685439" },
  },
};

/** Every colour the scene uses, as custom properties for the root element. */
export const paletteVars = (dark: boolean): Vars => {
  const p = dark ? DARK : LIGHT;
  const vars: Vars = {
    "--paper": p.paper,
    "--sheet": p.sheet,
    "--ink": p.ink,
    "--mute": p.mute,
    "--line": p.line,
    "--grid": p.grid,
    "--edge": p.edge,
    "--accent": p.accent,
    "--wash": p.wash,
    "--shadow": p.shadow,
    "--tree-shadow": p.treeShadow,
    "--win": p.window,
    "--lawn": p.lawn,
    "--road": p.road,
    "--pavement": p.pavement,
    "--path": p.path,
    "--water": p.water,
    "--crown": p.crown,
    "--crown-shade": p.crownShade,
    "--trunk": p.trunk,
    "--van": p.van,
  };
  for (const [id, surface] of Object.entries(p.materials)) {
    vars[`--mat-${id}`] = surface.wall;
    vars[`--mat-${id}-top`] = surface.top;
  }
  return vars;
};

export const lightVars = (light: FaceLight): Vars => ({
  "--l-top": light.top.toFixed(3),
  "--l-north": light.north.toFixed(3),
  "--l-east": light.east.toFixed(3),
  "--l-south": light.south.toFixed(3),
  "--l-west": light.west.toFixed(3),
});

/** One storey, in the stretched height unit that does not depend on the tilt. */
const STOREY = "calc(3.2 * var(--u1))";

/** Windows are painted on a wall as background layers, with no extra elements. */
export const windowStyle = (kind: WindowId | undefined): CSSProperties => {
  if (kind === "bands") {
    return {
      backgroundImage: `repeating-linear-gradient(to top, transparent 0, transparent calc(1.1 * var(--u1)), var(--win) calc(1.1 * var(--u1)), var(--win) calc(2.4 * var(--u1)), transparent calc(2.4 * var(--u1)), transparent ${STOREY})`,
    };
  }
  if (kind === "grid") {
    return {
      backgroundImage: [
        "repeating-linear-gradient(to right, var(--edge) 0, var(--edge) 1px, transparent 1px, transparent calc(2.4 * var(--m)))",
        `repeating-linear-gradient(to top, transparent 0, transparent calc(0.6 * var(--u1)), var(--win) calc(0.6 * var(--u1)), var(--win) calc(2.8 * var(--u1)), transparent calc(2.8 * var(--u1)), transparent ${STOREY})`,
      ].join(", "),
    };
  }
  if (kind === "door") {
    return {
      backgroundImage: "linear-gradient(var(--win), var(--win))",
      backgroundRepeat: "no-repeat",
      backgroundPosition: "50% 100%",
      backgroundSize: "calc(3.4 * var(--m)) calc(2.5 * var(--u1))",
    };
  }
  return {};
};
