import { Box } from "./Box";
import { Ground, type BuildingShadow, type TreeShadow } from "./Ground";
import { SECTIONS, TREES, VAN, type Part } from "./site";
import { css } from "./style";

/**
 * Stands a flat card upright and turns it against the camera, so it faces
 * the viewer however the model is spun. In the flat plan it lies centred on
 * its anchor.
 */
const upright = (half: string): string =>
  `translateY(calc((1 - var(--k)) * ${half})) rotateZ(calc(-1 * var(--turn))) rotateX(calc(var(--k) * -90deg))`;

const ANCHOR =
  "pointer-events-none absolute h-0 w-0 [transform-style:preserve-3d]";

interface TreeProps {
  x: number;
  y: number;
  r: number;
}

const Tree = ({ x, y, r }: TreeProps) => (
  <div
    className={ANCHOR}
    style={{ left: `calc(${x} * var(--m))`, top: `calc(${y} * var(--m))` }}
  >
    <div
      className="absolute bottom-0"
      style={{
        left: `calc(${-r} * var(--m))`,
        width: `calc(${2 * r} * var(--m))`,
        height: `calc(${2 * r} * var(--m) + ${1.5 * r} * var(--m) * var(--k))`,
        transformOrigin: "50% 100%",
        transform: upright(`calc(${r} * var(--m))`),
      }}
    >
      <span
        className="absolute bottom-0 left-1/2 w-[12%] -translate-x-1/2 [background:var(--trunk)]"
        style={{
          height: `calc(${1.9 * r} * var(--m) * var(--k))`,
          opacity: "var(--k)",
        }}
      />
      <span
        className="absolute left-0 top-0 aspect-square w-full rounded-full [background:radial-gradient(circle_at_36%_32%,var(--crown),var(--crown-shade))] [box-shadow:inset_0_0_0_1px_var(--line)]"
        style={{ filter: "brightness(var(--l-top))" }}
      />
    </div>
  </div>
);

const VAN_PART: Part = {
  x: VAN.from,
  y: VAN.y,
  w: VAN.w,
  d: VAN.d,
  h: VAN.h,
  material: "white",
  windows: "bands",
};

interface SceneProps {
  hovered: number;
  selected: number;
  /** The card is open, so the model moves aside for it on wide screens. */
  aside: boolean;
  shadows: ReadonlyArray<BuildingShadow>;
  treeShadows: ReadonlyArray<TreeShadow>;
  /** How far the sheet slides, in metres, to centre the selected building. */
  pan: readonly [number, number];
  onHover: (index: number) => void;
  onPick: (index: number) => void;
}

export const Scene = ({
  hovered,
  selected,
  aside,
  shadows,
  treeShadows,
  pan,
  onHover,
  onPick,
}: SceneProps) => (
  <div
    className={`absolute top-1/2 transition-[left] duration-1000 ease-out [transform-style:preserve-3d] ${
      aside ? "left-1/2 lg:left-[calc(55%-190px)]" : "left-1/2 lg:left-[55%]"
    }`}
    style={{
      width: "var(--S)",
      height: "calc(var(--S) * 0.6667)",
      // Read from the sheet outwards: turn it in its own plane, tilt it
      // back, pull it in slightly, then centre it on the stage.
      transform:
        "translate(-50%, -50%) scale(calc(1 - var(--k) * 0.08)) rotateX(calc(var(--k) * 58deg)) rotateZ(var(--turn))",
    }}
  >
    <div
      className="absolute inset-0 transition-transform duration-1000 ease-out [background:var(--sheet)] [transform-style:preserve-3d]"
      style={css({
        transform: `translate(calc(${pan[0]} * var(--m)), calc(${pan[1]} * var(--m)))`,
        boxShadow:
          "0 0 0 1px var(--edge), 0 calc(var(--k) * 36px) calc(var(--k) * 70px) rgb(0 0 0 / calc(var(--k) * 0.28))",
      })}
    >
      <Ground shadows={shadows} treeShadows={treeShadows} />

      {/* The drawing grid: fine lines every 5 m, stronger every 30 m. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(var(--grid) 1px, transparent 1px), linear-gradient(90deg, var(--grid) 1px, transparent 1px), linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px)",
          backgroundSize:
            "calc(5 * var(--m)) calc(5 * var(--m)), calc(5 * var(--m)) calc(5 * var(--m)), calc(30 * var(--m)) calc(30 * var(--m)), calc(30 * var(--m)) calc(30 * var(--m))",
        }}
      />

      <div className="pointer-events-none absolute left-0 top-0 h-0 w-0 animate-map-drive [transform-style:preserve-3d] motion-reduce:animate-none">
        <Box part={VAN_PART} wash={false} dim={false} />
      </div>

      {TREES.map(([x, y, r]) => (
        <Tree key={`${x}-${y}`} x={x} y={y} r={r} />
      ))}

      {SECTIONS.map((section, index) => {
        const active = index === hovered || index === selected;
        return (
          <div
            key={section.id}
            className="absolute left-0 top-0 h-0 w-0 cursor-pointer [transform-style:preserve-3d]"
            onPointerEnter={() => onHover(index)}
            onPointerLeave={() => onHover(-1)}
            onClick={(event) => {
              event.stopPropagation();
              onPick(index);
            }}
          >
            {section.parts.map((part, at) => (
              <Box
                key={at}
                part={part}
                wash={active}
                dim={selected >= 0 && selected !== index}
              />
            ))}
            <div
              className={ANCHOR}
              style={{
                left: `calc(${section.tag[0]} * var(--m))`,
                top: `calc(${section.tag[1]} * var(--m))`,
                transform: `translateZ(calc(${section.tag[2]} * var(--u)))`,
              }}
            >
              <span
                className={`absolute bottom-0 left-[-12px] flex h-6 w-6 items-center justify-center rounded-full border font-['JetBrains_Mono_Variable',ui-monospace,monospace] text-[10px] transition-colors duration-300 ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--sheet)]"
                    : "border-[var(--ink)] bg-[var(--sheet)] text-[var(--ink)]"
                }`}
                style={{
                  transformOrigin: "50% 100%",
                  transform: upright("12px"),
                }}
              >
                {section.number}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);
