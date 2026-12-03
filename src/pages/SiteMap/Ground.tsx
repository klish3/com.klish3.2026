import { LAWNS, PATHS, PAVEMENT, POND, ROAD, SHEET } from "./site";

export interface BuildingShadow {
  key: string;
  points: string;
  /** Drawn in the accent colour, for the hovered or selected building. */
  lit: boolean;
}

export interface TreeShadow {
  key: string;
  cx: number;
  cy: number;
  r: number;
}

interface GroundProps {
  shadows: ReadonlyArray<BuildingShadow>;
  treeShadows: ReadonlyArray<TreeShadow>;
}

/** The flat drawing under the model. It is authored in metres. */
export const Ground = ({ shadows, treeShadows }: GroundProps) => (
  <svg
    viewBox={`0 0 ${SHEET.w} ${SHEET.d}`}
    className="pointer-events-none absolute inset-0 h-full w-full"
    aria-hidden="true"
  >
    {LAWNS.map(([x, y, w, d]) => (
      <rect
        key={`lawn-${x}-${y}`}
        x={x}
        y={y}
        width={w}
        height={d}
        rx={3}
        className="[fill:var(--lawn)]"
      />
    ))}
    {PATHS.map(([x, y, w, d]) => (
      <rect
        key={`path-${x}-${y}`}
        x={x}
        y={y}
        width={w}
        height={d}
        className="[fill:var(--path)]"
      />
    ))}
    <ellipse
      cx={POND.x}
      cy={POND.y}
      rx={POND.rx}
      ry={POND.ry}
      strokeWidth={0.3}
      className="[fill:var(--water)] [stroke:var(--line)]"
    />
    <ellipse
      cx={POND.x - 2}
      cy={POND.y - 1}
      rx={POND.rx - 5}
      ry={POND.ry - 4}
      fill="none"
      strokeWidth={0.25}
      className="[stroke:var(--line)]"
    />

    <rect
      x={0}
      y={PAVEMENT.y}
      width={SHEET.w}
      height={PAVEMENT.d}
      className="[fill:var(--pavement)]"
    />
    <rect
      x={0}
      y={ROAD.y}
      width={SHEET.w}
      height={ROAD.d}
      className="[fill:var(--road)]"
    />
    <line
      x1={0}
      x2={SHEET.w}
      y1={ROAD.y + ROAD.d / 2}
      y2={ROAD.y + ROAD.d / 2}
      strokeWidth={0.35}
      strokeDasharray="4 3"
      className="[stroke:var(--sheet)]"
    />
    <line
      x1={0}
      x2={SHEET.w}
      y1={PAVEMENT.y}
      y2={PAVEMENT.y}
      strokeWidth={0.2}
      className="[stroke:var(--line)]"
    />

    {treeShadows.map((shadow) => (
      <circle
        key={shadow.key}
        cx={shadow.cx}
        cy={shadow.cy}
        r={shadow.r}
        className="[fill:var(--tree-shadow)]"
      />
    ))}
    {shadows.map((shadow) => (
      <polygon
        key={shadow.key}
        points={shadow.points}
        className={
          shadow.lit
            ? "[fill-opacity:0.3] [fill:var(--accent)]"
            : "[fill:var(--shadow)]"
        }
      />
    ))}

    <rect
      x={2}
      y={2}
      width={SHEET.w - 4}
      height={SHEET.d - 4}
      fill="none"
      strokeWidth={1}
      strokeDasharray="10 4 2 4"
      vectorEffect="non-scaling-stroke"
      className="[stroke:var(--edge)]"
    />
  </svg>
);
