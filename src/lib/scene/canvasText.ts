/** Canvas 2D type-setting helpers shared by the painted scenes. */

export const SANS = '"Space Grotesk Variable", system-ui, sans-serif';
export const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';
export const DISPLAY = '"Bebas Neue", Impact, sans-serif';
export const SERIF = '"Newsreader Variable", Georgia, serif';

export type Ctx = CanvasRenderingContext2D;

export interface Type {
  family: string;
  size: number;
  color: string;
  weight?: number;
  italic?: boolean;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  tracking?: number;
}

export const applyType = (c: Ctx, t: Type): void => {
  c.font = `${t.italic ? "italic " : ""}${t.weight ?? 400} ${t.size}px ${t.family}`;
  c.fillStyle = t.color;
  c.textAlign = t.align ?? "left";
  c.textBaseline = t.baseline ?? "alphabetic";
  if ("letterSpacing" in c) c.letterSpacing = `${t.tracking ?? 0}px`;
};

export const text = (
  c: Ctx,
  value: string,
  x: number,
  y: number,
  t: Type,
): void => {
  applyType(c, t);
  c.fillText(value, x, y);
};

/** The largest size, up to a limit, at which the text fits the width. */
export const fit = (
  c: Ctx,
  value: string,
  maxWidth: number,
  limit: number,
  t: Omit<Type, "size">,
): number => {
  applyType(c, { ...t, size: 100 });
  return Math.min(
    limit,
    (100 * maxWidth) / Math.max(c.measureText(value).width, 1),
  );
};

export const wrap = (
  c: Ctx,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  leading: number,
  t: Type,
): number => {
  applyType(c, t);
  let line = "";
  let cursor = y;
  for (const word of value.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > maxWidth) {
      c.fillText(line, x, cursor);
      cursor += leading;
      line = word;
    } else {
      line = next;
    }
  }
  if (line) {
    c.fillText(line, x, cursor);
    cursor += leading;
  }
  return cursor;
};

export const bar = (
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
