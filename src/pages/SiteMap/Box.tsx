import type { CSSProperties } from "react";
import type { Part } from "./site";
import { css, windowStyle } from "./style";

type Side = "north" | "east" | "south" | "west";

interface Wall {
  side: Side;
  /** Where the wall's left foot stands, in metres from the part's corner. */
  px: number;
  py: number;
  /** The turn that makes the wall face outwards. */
  turn: number;
  length: number;
}

const FACE =
  "absolute transition-opacity duration-500 [backface-visibility:hidden]";

/**
 * A rectangle standing on the ground and facing outwards. It starts lying
 * just north of the part's corner, tips up about its bottom edge, turns to
 * face the right way, then slides to its foot.
 */
const standing = (wall: Wall, lift: string, height: string): CSSProperties => ({
  left: 0,
  top: `calc(-1 * ${height})`,
  width: `calc(${wall.length} * var(--m))`,
  height,
  transformOrigin: "0 100%",
  transform: `translate3d(calc(${wall.px} * var(--m)), calc(${wall.py} * var(--m)), ${lift}) rotateZ(${wall.turn}deg) rotateX(-90deg)`,
});

interface BoxProps {
  part: Part;
  /** Tinted with the accent colour, for the hovered or selected building. */
  wash: boolean;
  /** Faded back while another building is selected. */
  dim: boolean;
}

/** One box of a building: four walls and either a flat top or a gable roof. */
export const Box = ({ part, wash, dim }: BoxProps) => {
  const { w, d, roof } = part;
  const walls: ReadonlyArray<Wall> = [
    { side: "south", px: 0, py: d, turn: 0, length: w },
    { side: "east", px: w, py: d, turn: -90, length: d },
    { side: "north", px: w, py: 0, turn: 180, length: w },
    { side: "west", px: 0, py: 0, turn: 90, length: d },
  ];

  const skin: CSSProperties = {
    boxShadow: wash
      ? "inset 0 0 0 1px var(--edge), inset 0 0 0 999px var(--wash)"
      : "inset 0 0 0 1px var(--edge)",
    opacity: dim ? 0.38 : 1,
  };
  const wallColour = `var(--mat-${part.material})`;
  const topColour = `var(--mat-${part.material}-top)`;
  const windows = windowStyle(part.windows);

  // The roof's run and rise in pixels; CSS works out the slope from them.
  const run = roof ? (roof.axis === "y" ? w : d) / 2 : 0;
  const gables = roof
    ? walls.filter(({ side }) =>
        roof.axis === "y"
          ? side === "north" || side === "south"
          : side === "east" || side === "west",
      )
    : [];

  return (
    <div
      className="absolute [transform-style:preserve-3d]"
      style={css({
        left: `calc(${part.x} * var(--m))`,
        top: `calc(${part.y} * var(--m))`,
        width: `calc(${w} * var(--m))`,
        height: `calc(${d} * var(--m))`,
        transform: `translateZ(calc(${part.z ?? 0} * var(--u)))`,
        "--hp": `calc(${part.h} * var(--u))`,
        "--run": `calc(${run} * var(--m))`,
        "--rp": `calc(${roof?.rise ?? 0} * var(--u))`,
        "--sl": "hypot(var(--run), var(--rp))",
        "--ang": "atan2(var(--rp), var(--run))",
      })}
    >
      {walls.map((wall) => (
        <span
          key={wall.side}
          className={FACE}
          style={{
            ...standing(wall, "0px", "var(--hp)"),
            ...skin,
            ...windows,
            backgroundColor: wallColour,
            filter: `brightness(var(--l-${wall.side}))`,
          }}
        />
      ))}

      {!roof && (
        <span
          className={`${FACE} inset-0`}
          style={{
            ...skin,
            transform: "translateZ(var(--hp))",
            backgroundColor: topColour,
            // In the flat plan, roofs carry a drawing hatch that fades as
            // the model rises.
            backgroundImage:
              "repeating-linear-gradient(45deg, color-mix(in srgb, var(--ink) calc(18% * (1 - var(--k))), transparent) 0, color-mix(in srgb, var(--ink) calc(18% * (1 - var(--k))), transparent) 1px, transparent 1px, transparent 5px)",
            filter: "brightness(var(--l-top))",
          }}
        />
      )}

      {roof?.axis === "y" && (
        <>
          <span
            className={`${FACE} left-0 top-0 h-full`}
            style={{
              ...skin,
              width: "var(--sl)",
              transformOrigin: "0 50%",
              transform: "translateZ(var(--hp)) rotateY(calc(-1 * var(--ang)))",
              backgroundColor: topColour,
              filter: "brightness(calc((var(--l-top) + var(--l-west)) / 2))",
            }}
          />
          <span
            className={`${FACE} right-0 top-0 h-full`}
            style={{
              ...skin,
              width: "var(--sl)",
              transformOrigin: "100% 50%",
              transform: "translateZ(var(--hp)) rotateY(var(--ang))",
              backgroundColor: topColour,
              filter: "brightness(calc((var(--l-top) + var(--l-east)) / 2))",
            }}
          />
        </>
      )}

      {roof?.axis === "x" && (
        <>
          <span
            className={`${FACE} left-0 top-0 w-full`}
            style={{
              ...skin,
              height: "var(--sl)",
              transformOrigin: "50% 0",
              transform: "translateZ(var(--hp)) rotateX(var(--ang))",
              backgroundColor: topColour,
              filter: "brightness(calc((var(--l-top) + var(--l-north)) / 2))",
            }}
          />
          <span
            className={`${FACE} bottom-0 left-0 w-full`}
            style={{
              ...skin,
              height: "var(--sl)",
              transformOrigin: "50% 100%",
              transform: "translateZ(var(--hp)) rotateX(calc(-1 * var(--ang)))",
              backgroundColor: topColour,
              filter: "brightness(calc((var(--l-top) + var(--l-south)) / 2))",
            }}
          />
        </>
      )}

      {gables.map((wall) => (
        <span
          key={`gable-${wall.side}`}
          className={FACE}
          style={{
            ...standing(wall, "var(--hp)", "var(--rp)"),
            ...skin,
            clipPath: "polygon(0 100%, 50% 0, 100% 100%)",
            backgroundColor: wallColour,
            filter: `brightness(var(--l-${wall.side}))`,
          }}
        />
      ))}
    </div>
  );
};
