import type { LayoutId, Sheet } from "../sheets";
import { seeded } from "./math";

const SANS = '"Space Grotesk Variable", system-ui, sans-serif';
const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';
const DISPLAY = '"Bebas Neue", Impact, sans-serif';
const SERIF = '"Newsreader Variable", Georgia, serif';

/** Faces that must be loaded before any sheet is painted. */
export const SHEET_FONTS: ReadonlyArray<string> = [
  '400 32px "Space Grotesk Variable"',
  '700 32px "Space Grotesk Variable"',
  '500 32px "JetBrains Mono Variable"',
  '700 32px "JetBrains Mono Variable"',
  '400 32px "Bebas Neue"',
  '500 32px "Newsreader Variable"',
  'italic 500 32px "Newsreader Variable"',
];

type Ctx = CanvasRenderingContext2D;

interface Type {
  family: string;
  size: number;
  color: string;
  weight?: number;
  italic?: boolean;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  tracking?: number;
}

interface Job {
  c: Ctx;
  W: number;
  H: number;
  /** One hundredth of the sheet width: every measurement is in these. */
  u: number;
  s: Sheet;
  rand: () => number;
}

type Painter = (job: Job) => void;

const applyType = (c: Ctx, t: Type): void => {
  c.font = `${t.italic ? "italic " : ""}${t.weight ?? 400} ${t.size}px ${t.family}`;
  c.fillStyle = t.color;
  c.textAlign = t.align ?? "left";
  c.textBaseline = t.baseline ?? "alphabetic";
  if ("letterSpacing" in c) c.letterSpacing = `${t.tracking ?? 0}px`;
};

const text = (c: Ctx, value: string, x: number, y: number, t: Type): void => {
  applyType(c, t);
  c.fillText(value, x, y);
};

/** The largest size, up to a limit, at which the text fits the width. */
const fit = (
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

const wrap = (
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

const bar = (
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

const pen = (c: Ctx, color: string, width: number): void => {
  c.strokeStyle = color;
  c.lineWidth = width;
};

const ring = (c: Ctx, x: number, y: number, r: number): void => {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
};

/** A ruled ledger of totals. */
const ledger: Painter = ({ c, W, H, u, s }) => {
  const m = 8 * u;
  const { ink, accent, poster } = s;
  text(c, poster.head.toUpperCase(), m, m + 2.4 * u, {
    family: MONO,
    weight: 700,
    size: 2.6 * u,
    color: ink,
    tracking: 0.5 * u,
  });
  text(c, "Nº 01", W - m, m + 2.4 * u, {
    family: MONO,
    weight: 700,
    size: 2.6 * u,
    color: accent,
    align: "right",
  });
  bar(c, m, m + 5 * u, W - 2 * m, 0.9 * u, ink);
  const headSize = fit(c, poster.sub, W - 2 * m, 13 * u, {
    family: SERIF,
    weight: 500,
    italic: true,
    color: ink,
  });
  text(c, poster.sub, m, m + 19 * u, {
    family: SERIF,
    weight: 500,
    italic: true,
    size: headSize,
    color: ink,
  });

  const top = m + 26 * u;
  const bottom = H - m - 13 * u;
  const rowH = (bottom - top) / poster.rows.length;
  poster.rows.forEach(([figure, label], i) => {
    const y = top + rowH * (i + 1);
    bar(c, m, y - rowH, W - 2 * m, 0.18 * u, ink);
    text(c, figure, m, y - rowH * 0.14, {
      family: DISPLAY,
      size: Math.min(rowH * 0.9, 17 * u),
      color: i === 0 ? accent : ink,
    });
    text(c, label, W - m, y - rowH * 0.2, {
      family: MONO,
      weight: 500,
      size: 2.5 * u,
      color: ink,
      align: "right",
    });
  });
  bar(c, m, bottom, W - 2 * m, 0.5 * u, ink);
  text(c, poster.foot, m, H - m - 4 * u, {
    family: SANS,
    weight: 700,
    size: 3 * u,
    color: ink,
  });

  c.save();
  c.translate(W - m - 8 * u, H - m - 5.5 * u);
  c.rotate(-0.22);
  pen(c, accent, 0.5 * u);
  ring(c, 0, 0, 6.4 * u);
  c.stroke();
  pen(c, accent, 0.18 * u);
  ring(c, 0, 0, 5.3 * u);
  c.stroke();
  text(c, "COUNTED", 0, 0.8 * u, {
    family: MONO,
    weight: 700,
    size: 1.9 * u,
    color: accent,
    align: "center",
  });
  c.restore();
};

/** A release run sheet: steps ticked off, hazard tape along the foot. */
const runsheet: Painter = ({ c, W, H, u, s }) => {
  const m = 7 * u;
  const { ink, paper, poster } = s;
  bar(c, 0, 0, W, 9 * u, ink);
  text(c, "RUN SHEET", m, 6 * u, {
    family: MONO,
    weight: 700,
    size: 3 * u,
    color: paper,
    tracking: 0.6 * u,
  });
  text(c, "RELEASE", W - m, 6 * u, {
    family: MONO,
    weight: 700,
    size: 3 * u,
    color: paper,
    align: "right",
    tracking: 0.6 * u,
  });

  const head = poster.head.toUpperCase();
  const size = fit(c, head, W - 2 * m, 60 * u, { family: DISPLAY, color: ink });
  const baseline = 13 * u + size * 0.7;
  text(c, head, m, baseline, { family: DISPLAY, size, color: ink });
  let y = baseline + 7.5 * u;
  text(c, poster.sub, m, y, {
    family: SANS,
    weight: 700,
    size: 5.2 * u,
    color: ink,
  });
  y += 4.5 * u;
  bar(c, m, y, W - 2 * m, 0.8 * u, ink);

  const bottom = H - 36 * u;
  const rowH = (bottom - y) / poster.rows.length;
  poster.rows.forEach(([num, label], i) => {
    const top = y + rowH * i;
    const mid = top + rowH / 2 + 0.4 * u;
    bar(c, m, mid - 4.5 * u, 9 * u, 9 * u, ink);
    text(c, num, m + 4.5 * u, mid + 0.3 * u, {
      family: MONO,
      weight: 700,
      size: 4 * u,
      color: paper,
      align: "center",
      baseline: "middle",
    });
    text(c, label, m + 13 * u, mid + 0.3 * u, {
      family: SANS,
      weight: 700,
      size: 4.8 * u,
      color: ink,
      baseline: "middle",
    });
    const bx = W - m - 7 * u;
    pen(c, ink, 0.6 * u);
    c.strokeRect(bx, mid - 3.5 * u, 7 * u, 7 * u);
    c.beginPath();
    c.moveTo(bx + 1.4 * u, mid);
    c.lineTo(bx + 3 * u, mid + 1.8 * u);
    c.lineTo(bx + 6.8 * u, mid - 3.4 * u);
    c.lineWidth = 1.1 * u;
    c.stroke();
    bar(c, m, top + rowH - 0.15 * u, W - 2 * m, 0.3 * u, ink);
  });

  const cut = poster.foot.indexOf(" ");
  text(c, poster.foot.slice(0, cut), m, H - 12 * u, {
    family: DISPLAY,
    size: 27 * u,
    color: ink,
  });
  text(c, poster.foot.slice(cut + 1), m + 14 * u, H - 13.2 * u, {
    family: SANS,
    weight: 700,
    size: 4.4 * u,
    color: ink,
  });
  text(c, "React · Node · Java", m + 14 * u, H - 19.6 * u, {
    family: MONO,
    weight: 500,
    size: 2.8 * u,
    color: ink,
  });

  c.save();
  c.beginPath();
  c.rect(0, H - 7 * u, W, 7 * u);
  c.clip();
  c.fillStyle = ink;
  for (let x = -12 * u; x < W + 12 * u; x += 8 * u) {
    c.beginPath();
    c.moveTo(x, H);
    c.lineTo(x + 4 * u, H);
    c.lineTo(x + 11 * u, H - 7 * u);
    c.lineTo(x + 7 * u, H - 7 * u);
    c.closePath();
    c.fill();
  }
  c.restore();
};

/** An architect's print: the host shell, the federated remote and what they share. */
const blueprint: Painter = ({ c, W, H, u, s }) => {
  const { ink, accent, poster } = s;
  c.globalAlpha = 0.12;
  for (let x = 0; x <= W; x += 5 * u) bar(c, x, 0, 0.12 * u, H, ink);
  for (let y = 0; y <= H; y += 5 * u) bar(c, 0, y, W, 0.12 * u, ink);
  c.globalAlpha = 0.22;
  for (let x = 0; x <= W; x += 25 * u) bar(c, x, 0, 0.2 * u, H, ink);
  for (let y = 0; y <= H; y += 25 * u) bar(c, 0, y, W, 0.2 * u, ink);
  c.globalAlpha = 1;

  const m = 6 * u;
  pen(c, ink, 0.5 * u);
  c.strokeRect(m, m, W - 2 * m, H - 2 * m);
  pen(c, ink, 0.15 * u);
  c.strokeRect(
    m + 1.2 * u,
    m + 1.2 * u,
    W - 2 * m - 2.4 * u,
    H - 2 * m - 2.4 * u,
  );

  const x0 = m + 5 * u;
  const inner = W - 2 * x0;
  text(c, "DRAWING 03", x0, m + 8 * u, {
    family: MONO,
    weight: 700,
    size: 2.4 * u,
    color: accent,
    tracking: 0.5 * u,
  });
  const size = fit(c, poster.head, inner, 11 * u, {
    family: SANS,
    weight: 700,
    color: ink,
  });
  text(c, poster.head, x0, m + 19 * u, {
    family: SANS,
    weight: 700,
    size,
    color: ink,
  });
  text(c, poster.sub, x0, m + 25 * u, {
    family: MONO,
    weight: 500,
    size: 2.9 * u,
    color: ink,
  });

  const hy = m + 32 * u;
  const hh = 46 * u;
  pen(c, ink, 0.45 * u);
  c.strokeRect(x0, hy, inner, hh);
  text(c, "HOST", x0 + 2.5 * u, hy + 5 * u, {
    family: MONO,
    weight: 700,
    size: 2.6 * u,
    color: ink,
    tracking: 0.4 * u,
  });
  text(c, poster.foot, x0 + 2.5 * u, hy + 9 * u, {
    family: MONO,
    weight: 500,
    size: 2.2 * u,
    color: ink,
  });
  bar(c, x0, hy + 12 * u, inner, 0.2 * u, ink);
  pen(c, ink, 0.2 * u);
  for (let i = 0; i < 3; i++)
    c.strokeRect(x0 + 3 * u, hy + 16 * u + i * 8 * u, 15 * u, 5 * u);

  const rx = x0 + 22 * u;
  const ry = hy + 16 * u;
  const rw = inner - 25 * u;
  const rh = hh - 19.5 * u;
  c.save();
  c.beginPath();
  c.rect(rx, ry, rw, rh);
  c.clip();
  c.globalAlpha = 0.28;
  pen(c, accent, 0.15 * u);
  for (let d = -rh; d < rw; d += 2.2 * u) {
    c.beginPath();
    c.moveTo(rx + d, ry + rh);
    c.lineTo(rx + d + rh, ry);
    c.stroke();
  }
  c.restore();
  c.setLineDash([1.6 * u, 1 * u]);
  pen(c, accent, 0.5 * u);
  c.strokeRect(rx, ry, rw, rh);
  c.setLineDash([]);
  text(c, "REMOTE", rx + 2.5 * u, ry + 5.5 * u, {
    family: MONO,
    weight: 700,
    size: 2.6 * u,
    color: accent,
    tracking: 0.4 * u,
  });
  const remoteSize = fit(c, "Claims Dashboard", rw - 5 * u, 5 * u, {
    family: SANS,
    weight: 700,
    color: ink,
  });
  text(c, "Claims Dashboard", rx + 2.5 * u, ry + 12 * u, {
    family: SANS,
    weight: 700,
    size: remoteSize,
    color: ink,
  });

  const ny = hy + hh + 11 * u;
  text(c, "DEPENDENCY CONTRACT", x0, ny - 1 * u, {
    family: MONO,
    weight: 700,
    size: 2.3 * u,
    color: accent,
  });
  text(c, "singleton vs shared", x0, ny + 3 * u, {
    family: MONO,
    weight: 500,
    size: 2.3 * u,
    color: ink,
  });
  ["React 19", "Router v7"].forEach((label, i) => {
    const nx = x0 + inner * (0.56 + 0.3 * i);
    pen(c, ink, 0.3 * u);
    c.beginPath();
    c.moveTo(nx, hy + hh);
    c.lineTo(nx, ny - 6 * u);
    c.stroke();
    ring(c, nx, ny, 6 * u);
    c.stroke();
    c.fillStyle = ink;
    ring(c, nx, hy + hh, 0.8 * u);
    c.fill();
    text(c, label, nx, ny + 0.8 * u, {
      family: MONO,
      weight: 700,
      size: 2 * u,
      color: ink,
      align: "center",
    });
  });

  let y = ny + 13 * u;
  for (const [num, note] of poster.rows) {
    text(c, `${num}.`, x0, y, {
      family: MONO,
      weight: 700,
      size: 2.5 * u,
      color: accent,
    });
    text(c, note, x0 + 5 * u, y, {
      family: MONO,
      weight: 500,
      size: 2.5 * u,
      color: ink,
    });
    y += 4.3 * u;
  }
  text(c, "SHEET 03 · NOT TO SCALE", W - x0, H - m - 4 * u, {
    family: MONO,
    weight: 500,
    size: 2 * u,
    color: ink,
    align: "right",
  });
};

/** A dark report cover: rings closing in on one point. */
const report: Painter = ({ c, W, H, u, s }) => {
  const m = 8 * u;
  const { ink, accent, poster } = s;
  text(c, "REPORT", m, m + 2.6 * u, {
    family: MONO,
    weight: 700,
    size: 2.6 * u,
    color: ink,
    tracking: 0.6 * u,
  });
  text(c, poster.foot.toUpperCase(), W - m, m + 2.6 * u, {
    family: MONO,
    weight: 500,
    size: 2.6 * u,
    color: ink,
    align: "right",
  });
  bar(c, m, m + 5.5 * u, W - 2 * m, 0.25 * u, ink);

  const cx = W * 0.6;
  const cy = m + 36 * u;
  for (let i = 1; i <= 9; i++) {
    c.globalAlpha = 0.95 - i * 0.08;
    pen(c, ink, 0.22 * u);
    ring(c, cx, cy, i * 3.5 * u);
    c.stroke();
  }
  c.globalAlpha = 0.5;
  bar(c, cx - 34 * u, cy - 0.1 * u, 68 * u, 0.2 * u, ink);
  bar(c, cx - 0.1 * u, cy - 34 * u, 0.2 * u, 68 * u, ink);
  c.globalAlpha = 1;
  c.fillStyle = accent;
  ring(c, cx, cy, 5 * u);
  c.fill();

  const [first, ...rest] = poster.head.split(" ");
  const second = rest.join(" ");
  const size = fit(c, second, W - 2 * m, 13 * u, {
    family: SANS,
    weight: 700,
    color: ink,
  });
  const y = m + 74 * u;
  text(c, first, m, y, { family: SANS, weight: 700, size, color: ink });
  text(c, second, m, y + size * 1.02, {
    family: SANS,
    weight: 700,
    size,
    color: ink,
  });
  text(c, poster.sub, m, y + size * 1.02 + 7 * u, {
    family: SERIF,
    weight: 500,
    italic: true,
    size: 5 * u,
    color: accent,
  });

  let rowY = y + size * 1.02 + 15.5 * u;
  for (const [num, label] of poster.rows) {
    bar(c, m, rowY - 2 * u, 1.8 * u, 1.8 * u, accent);
    text(c, num, m + 3.6 * u, rowY, {
      family: MONO,
      weight: 700,
      size: 2.5 * u,
      color: ink,
    });
    text(c, label, m + 10 * u, rowY, {
      family: SANS,
      weight: 400,
      size: 3.3 * u,
      color: ink,
    });
    rowY += 5.3 * u;
  }
  bar(c, m, H - m - 1 * u, W - 2 * m, 1 * u, accent);
};

/** A page from the on-call runbook, with a pulse across it. */
const runbook: Painter = ({ c, W, H, u, s }) => {
  const m = 7 * u;
  const { ink, accent, paper, poster } = s;
  bar(c, 0, 0, W, 17 * u, accent);
  text(c, "RUNBOOK", m, 13 * u, {
    family: DISPLAY,
    size: 11 * u,
    color: paper,
  });
  text(c, poster.sub.toUpperCase(), W - m, 10.6 * u, {
    family: MONO,
    weight: 700,
    size: 2.1 * u,
    color: paper,
    align: "right",
  });

  const size = fit(c, poster.head, W - 2 * m, 52 * u, {
    family: DISPLAY,
    color: ink,
  });
  const baseline = 22 * u + size * 0.7;
  text(c, poster.head, m, baseline, { family: DISPLAY, size, color: ink });

  const py = baseline + 10 * u;
  pen(c, accent, 0.7 * u);
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(0, py);
  for (let x = 0; x < W; x += 22 * u) {
    c.lineTo(x + 9 * u, py);
    c.lineTo(x + 11 * u, py - 6.5 * u);
    c.lineTo(x + 13.5 * u, py + 4.5 * u);
    c.lineTo(x + 15.2 * u, py);
  }
  c.lineTo(W, py);
  c.stroke();

  const top = py + 9 * u;
  const bottom = H - m - 8 * u;
  const rowH = (bottom - top) / poster.rows.length;
  poster.rows.forEach(([label, value], i) => {
    const mid = top + rowH * (i + 0.5);
    bar(c, m, top + rowH * i, W - 2 * m, 0.2 * u, ink);
    c.fillStyle = accent;
    ring(c, m + 1.6 * u, mid, 1.3 * u);
    c.fill();
    text(c, label, m + 6 * u, mid + 0.2 * u, {
      family: SANS,
      weight: 700,
      size: 3.3 * u,
      color: ink,
      baseline: "middle",
    });
    text(c, value.toUpperCase(), W - m, mid + 0.2 * u, {
      family: MONO,
      weight: 700,
      size: 2.4 * u,
      color: accent,
      align: "right",
      baseline: "middle",
    });
  });
  bar(c, m, bottom, W - 2 * m, 0.5 * u, ink);
  text(c, poster.foot, m, H - m - 1.5 * u, {
    family: MONO,
    weight: 500,
    size: 2.2 * u,
    color: ink,
  });
};

/** An API sheet: three layers and what the middle one does. */
const api: Painter = ({ c, W, H, u, s }) => {
  const m = 7 * u;
  const { ink, accent, paper, poster } = s;
  const size = fit(c, poster.head, 56 * u, 34 * u, {
    family: SANS,
    weight: 700,
    color: accent,
  });
  text(c, poster.head, m - size * 0.04, m + size * 0.74, {
    family: SANS,
    weight: 700,
    size,
    color: accent,
  });
  const words = poster.sub.split(" ");
  const half = Math.ceil(words.length / 2);
  text(c, words.slice(0, half).join(" "), W - m, m + 6 * u, {
    family: MONO,
    weight: 700,
    size: 3 * u,
    color: ink,
    align: "right",
  });
  text(c, words.slice(half).join(" "), W - m, m + 10.4 * u, {
    family: MONO,
    weight: 700,
    size: 3 * u,
    color: ink,
    align: "right",
  });
  bar(c, m, m + size * 0.74 + 5 * u, W - 2 * m, 0.7 * u, ink);

  const layers: ReadonlyArray<readonly [string, string]> = [
    ["FRONT ENDS", "React"],
    ["BFF", "NestJS"],
    ["SERVICES", "Java"],
  ];
  let y = m + size * 0.74 + 12 * u;
  layers.forEach(([name, tech], i) => {
    const filled = i === 1;
    if (filled) bar(c, m, y, W - 2 * m, 13 * u, accent);
    pen(c, filled ? accent : ink, 0.5 * u);
    c.strokeRect(m, y, W - 2 * m, 13 * u);
    text(c, name, m + 4 * u, y + 8 * u, {
      family: MONO,
      weight: 700,
      size: 3.4 * u,
      color: filled ? paper : ink,
      tracking: 0.3 * u,
    });
    text(c, tech, W - m - 4 * u, y + 8.2 * u, {
      family: SANS,
      weight: 700,
      size: 4.4 * u,
      color: filled ? paper : ink,
      align: "right",
    });
    if (i < layers.length - 1) {
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(W / 2 - 1.8 * u, y + 14.4 * u);
      c.lineTo(W / 2 + 1.8 * u, y + 14.4 * u);
      c.lineTo(W / 2, y + 17.6 * u);
      c.closePath();
      c.fill();
    }
    y += 19 * u;
  });

  y += 2 * u;
  for (const [key, label] of poster.rows) {
    text(c, key, m, y, {
      family: MONO,
      weight: 700,
      size: 2.7 * u,
      color: accent,
    });
    text(c, label, m + 22 * u, y, {
      family: SANS,
      weight: 400,
      size: 3.2 * u,
      color: ink,
    });
    c.globalAlpha = 0.35;
    bar(c, m, y + 1.6 * u, W - 2 * m, 0.15 * u, ink);
    c.globalAlpha = 1;
    y += 5.2 * u;
  }
  bar(c, 0, H - 8 * u, W, 8 * u, ink);
  text(c, poster.foot, m, H - 3.1 * u, {
    family: MONO,
    weight: 500,
    size: 2.4 * u,
    color: paper,
  });
};

/** A printer's proof: crop marks, colour bars and thumbnails of the output. */
const proof: Painter = ({ c, W, H, u, s, rand }) => {
  const m = 9 * u;
  const { ink, accent, paper, poster } = s;
  pen(c, ink, 0.15 * u);
  for (const [cx, cy, dx, dy] of [
    [m - 3 * u, m - 3 * u, -1, -1],
    [W - m + 3 * u, m - 3 * u, 1, -1],
    [m - 3 * u, H - m + 3 * u, -1, 1],
    [W - m + 3 * u, H - m + 3 * u, 1, 1],
  ] as const) {
    c.beginPath();
    c.moveTo(cx, cy - dy * 1 * u);
    c.lineTo(cx, cy + dy * 4 * u);
    c.moveTo(cx - dx * 1 * u, cy);
    c.lineTo(cx + dx * 4 * u, cy);
    c.stroke();
  }
  for (const [tx, ty] of [
    [W / 2, m - 4 * u],
    [W / 2, H - m + 4 * u],
  ] as const) {
    ring(c, tx, ty, 1.5 * u);
    c.stroke();
    c.beginPath();
    c.moveTo(tx - 2.6 * u, ty);
    c.lineTo(tx + 2.6 * u, ty);
    c.moveTo(tx, ty - 2.6 * u);
    c.lineTo(tx, ty + 2.6 * u);
    c.stroke();
  }

  text(c, `${poster.foot.toUpperCase()} 07`, m, m + 5 * u, {
    family: MONO,
    weight: 700,
    size: 2.4 * u,
    color: ink,
    tracking: 0.5 * u,
  });
  text(c, "CHECKED", W - m, m + 5 * u, {
    family: MONO,
    weight: 700,
    size: 2.4 * u,
    color: accent,
    align: "right",
    tracking: 0.5 * u,
  });
  const [first, ...rest] = poster.head.split(" ");
  const second = rest.join(" ");
  const size = fit(c, second, W - 2 * m, 16 * u, {
    family: SERIF,
    weight: 500,
    color: ink,
  });
  text(c, first, m, m + 21 * u, {
    family: SERIF,
    weight: 500,
    italic: true,
    size,
    color: ink,
  });
  text(c, second, m, m + 21 * u + size * 0.96, {
    family: SERIF,
    weight: 500,
    size,
    color: ink,
  });
  text(c, poster.sub.toUpperCase(), m, m + 27 * u + size * 0.96, {
    family: MONO,
    weight: 500,
    size: 2.3 * u,
    color: ink,
    tracking: 0.3 * u,
  });

  const gridTop = m + 33 * u + size * 0.96;
  const gap = 4 * u;
  const tw = (W - 2 * m - 2 * gap) / 3;
  const th = 21 * u;
  for (let i = 0; i < 6; i++) {
    const x = m + (i % 3) * (tw + gap);
    const y = gridTop + Math.floor(i / 3) * (th + gap);
    const hot = i === 4;
    if (hot) bar(c, x, y, tw, th, accent);
    pen(c, hot ? accent : ink, 0.2 * u);
    c.strokeRect(x, y, tw, th);
    const tone = hot ? paper : ink;
    bar(c, x + 2 * u, y + 2 * u, tw * 0.45, 1.6 * u, tone);
    c.globalAlpha = 0.55;
    for (let k = 0; k < 6; k++)
      bar(
        c,
        x + 2 * u,
        y + 6 * u + k * 2.2 * u,
        (tw - 4 * u) * (0.5 + rand() * 0.5),
        0.6 * u,
        tone,
      );
    c.globalAlpha = 1;
  }

  let y = gridTop + 2 * th + gap + 8 * u;
  for (const [key, label] of poster.rows) {
    text(c, key, m, y, {
      family: MONO,
      weight: 700,
      size: 2.5 * u,
      color: accent,
    });
    text(c, label, m + 5 * u, y, {
      family: SANS,
      weight: 400,
      size: 3 * u,
      color: ink,
    });
    y += 4.5 * u;
  }

  const swatches = [
    "#00a3e0",
    accent,
    "#ffd400",
    ink,
    "#555555",
    "#8a8a8a",
    "#bdbdbd",
  ];
  swatches.forEach((colour, i) =>
    bar(c, m + i * 4.2 * u, H - m - 0.5 * u, 3.6 * u, 3 * u, colour),
  );
};

/** A wall poster: the name set as large as it will go, then the demands. */
const manifesto: Painter = ({ c, W, H, u, s }) => {
  const m = 6 * u;
  const { ink, accent, poster } = s;
  let y = m;
  for (const word of poster.head.toUpperCase().split(" ")) {
    const size = fit(c, word, W - 2 * m, 62 * u, {
      family: DISPLAY,
      color: ink,
    });
    y += size * 0.7;
    text(c, word, m, y, { family: DISPLAY, size, color: ink });
    y += 3 * u;
  }
  y += 5.5 * u;
  text(c, poster.sub, m, y, {
    family: SANS,
    weight: 700,
    size: 4.4 * u,
    color: accent,
  });
  y += 3.5 * u;
  bar(c, m, y, W - 2 * m, 1 * u, accent);

  const bottom = H - 17 * u;
  const rowH = (bottom - y) / poster.rows.length;
  poster.rows.forEach(([num, label], i) => {
    const base = y + rowH * (i + 1) - rowH * 0.3;
    text(c, num, m, base, {
      family: MONO,
      weight: 700,
      size: 3 * u,
      color: accent,
    });
    const size = fit(
      c,
      label,
      W - 2 * m - 8 * u,
      Math.min(6.4 * u, rowH * 0.62),
      { family: SANS, weight: 700, color: ink },
    );
    text(c, label, m + 8 * u, base, {
      family: SANS,
      weight: 700,
      size,
      color: ink,
    });
    bar(c, m, y + rowH * (i + 1) - 0.15 * u, W - 2 * m, 0.3 * u, accent);
  });
  bar(c, 0, H - 14 * u, W, 14 * u, accent);
  const footSize = fit(c, poster.foot.toUpperCase(), W - 2 * m, 9 * u, {
    family: DISPLAY,
    color: ink,
  });
  text(c, poster.foot.toUpperCase(), m, H - 3.8 * u, {
    family: DISPLAY,
    size: footSize,
    color: ink,
  });
};

/** A workshop flyer with tear-off tabs. */
const flyer: Painter = ({ c, W, H, u, s }) => {
  const m = 7 * u;
  const { ink, accent, paper, poster } = s;

  // exhaust: dots thinning out behind the rocket
  c.fillStyle = accent;
  for (let i = 0; i < 9; i++) {
    for (let j = -3; j <= 3; j++) {
      const along = 8 * u + i * 4.4 * u;
      const r = Math.max(0, 1.7 * u * (1 - i / 9) * (1 - Math.abs(j) / 4.5));
      ring(
        c,
        W * 0.5 - along * 0.62 + j * 2.6 * u * 0.78,
        36 * u + along * 0.78 + j * 2.6 * u * 0.62,
        r,
      );
      c.fill();
    }
  }
  c.save();
  c.translate(W * 0.56, 30 * u);
  c.rotate(0.67);
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(0, -24 * u);
  c.bezierCurveTo(7 * u, -17 * u, 7.5 * u, -9 * u, 7 * u, 8 * u);
  c.lineTo(-7 * u, 8 * u);
  c.bezierCurveTo(-7.5 * u, -9 * u, -7 * u, -17 * u, 0, -24 * u);
  c.fill();
  c.beginPath();
  c.moveTo(-7 * u, -1 * u);
  c.lineTo(-14 * u, 11 * u);
  c.lineTo(-7 * u, 8 * u);
  c.moveTo(7 * u, -1 * u);
  c.lineTo(14 * u, 11 * u);
  c.lineTo(7 * u, 8 * u);
  c.fill();
  c.fillStyle = paper;
  ring(c, 0, -8 * u, 3 * u);
  c.fill();
  c.restore();

  const head = poster.head.toUpperCase();
  const size = fit(c, head, W - 2 * m, 42 * u, { family: DISPLAY, color: ink });
  const baseline = 64 * u + size * 0.7;
  text(c, head, m, baseline, { family: DISPLAY, size, color: ink });
  text(c, poster.sub, m, baseline + 8.5 * u, {
    family: SANS,
    weight: 700,
    size: 6.4 * u,
    color: accent,
  });
  bar(c, m, baseline + 12 * u, W - 2 * m, 0.8 * u, ink);

  let y = baseline + 26 * u;
  for (const [figure, label] of poster.rows) {
    text(c, figure, m, y, { family: DISPLAY, size: 15 * u, color: accent });
    wrap(c, label, m + 11 * u, y - 6 * u, W - 2 * m - 11 * u, 5 * u, {
      family: SANS,
      weight: 700,
      size: 4.2 * u,
      color: ink,
    });
    y += 14.5 * u;
  }
  text(c, poster.foot, m, H - 18 * u, {
    family: MONO,
    weight: 500,
    size: 2.5 * u,
    color: ink,
  });

  const tabs = 7;
  c.setLineDash([1.2 * u, 1 * u]);
  pen(c, ink, 0.25 * u);
  c.beginPath();
  c.moveTo(0, H - 14 * u);
  c.lineTo(W, H - 14 * u);
  for (let i = 1; i < tabs; i++) {
    c.moveTo((W * i) / tabs, H - 14 * u);
    c.lineTo((W * i) / tabs, H);
  }
  c.stroke();
  c.setLineDash([]);
  for (let i = 0; i < tabs; i++) {
    c.save();
    c.translate((W * (i + 0.5)) / tabs + 0.9 * u, H - 1.4 * u);
    c.rotate(-Math.PI / 2);
    text(c, poster.head, 0, 0, {
      family: MONO,
      weight: 700,
      size: 2.2 * u,
      color: ink,
    });
    c.restore();
  }
};

/** A photocopied zine cover: a field of dots, a prompt and a checklist. */
const zine: Painter = ({ c, W, H, u, s }) => {
  const m = 7 * u;
  const { ink, accent, poster } = s;
  text(c, `> ${poster.sub}_`, m, m + 3 * u, {
    family: MONO,
    weight: 700,
    size: 2.6 * u,
    color: ink,
  });
  text(c, poster.foot.toUpperCase(), W - m, m + 3 * u, {
    family: MONO,
    weight: 700,
    size: 2.6 * u,
    color: accent,
    align: "right",
  });

  const columns = 30;
  const rows = 20;
  const cell = (W - 2 * m) / columns;
  const top = m + 7 * u;
  c.fillStyle = ink;
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < columns; gx++) {
      const wave =
        Math.sin(gx * 0.42 + Math.sin(gy * 0.31) * 2.2) *
        Math.cos(gy * 0.36 - gx * 0.11);
      const v = 0.5 + 0.5 * wave;
      ring(
        c,
        m + (gx + 0.5) * cell,
        top + (gy + 0.5) * cell,
        cell * 0.47 * v * v + cell * 0.03,
      );
      c.fill();
    }
  }

  let y = top + rows * cell + 5 * u;
  for (const word of poster.head.toUpperCase().split(" ")) {
    const size = fit(c, word, W - 2 * m, 40 * u, {
      family: DISPLAY,
      color: accent,
    });
    y += size * 0.7;
    text(c, word, m, y, { family: DISPLAY, size, color: accent });
    y += 2.4 * u;
  }
  y += 6 * u;
  for (const [mark, label] of poster.rows) {
    if (y > H - m) break;
    text(c, `[${mark}]`, m, y, {
      family: MONO,
      weight: 700,
      size: 2.6 * u,
      color: ink,
    });
    text(c, label, m + 7 * u, y, {
      family: MONO,
      weight: 500,
      size: 2.6 * u,
      color: accent,
    });
    y += 4.8 * u;
  }
};

const PAINTERS: Record<LayoutId, Painter> = {
  ledger,
  runsheet,
  blueprint,
  report,
  runbook,
  api,
  proof,
  manifesto,
  flyer,
  zine,
};

let grainTile: HTMLCanvasElement | null = null;

const grain = (): HTMLCanvasElement => {
  if (grainTile) return grainTile;
  const tile = document.createElement("canvas");
  tile.width = 256;
  tile.height = 256;
  const g = tile.getContext("2d");
  if (g) {
    const image = g.createImageData(256, 256);
    const rand = seeded(7);
    for (let i = 0; i < image.data.length; i += 4) {
      const v = 128 + (rand() - 0.5) * 120;
      image.data[i] = v;
      image.data[i + 1] = v;
      image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
    g.putImageData(image, 0, 0);
  }
  grainTile = tile;
  return tile;
};

/** What printing and handling do to every sheet: tooth, specks, worn edges, creases. */
const finish = ({ c, W, H, u, s, rand }: Job): void => {
  const pattern = c.createPattern(grain(), "repeat");
  if (pattern) {
    c.save();
    c.globalCompositeOperation = "overlay";
    c.globalAlpha = 0.24;
    c.fillStyle = pattern;
    c.fillRect(0, 0, W, H);
    c.restore();
  }
  for (let i = 0; i < 240; i++) {
    c.globalAlpha = 0.2 + rand() * 0.4;
    c.fillStyle = rand() > 0.45 ? s.paper : "#3a352c";
    ring(c, rand() * W, rand() * H, (0.04 + rand() * rand() * 0.28) * u);
    c.fill();
  }
  c.globalAlpha = 1;
  const edge = c.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.45,
    W / 2,
    H / 2,
    Math.hypot(W, H) * 0.56,
  );
  edge.addColorStop(0, "rgba(0,0,0,0)");
  edge.addColorStop(1, "rgba(0,0,0,0.13)");
  c.fillStyle = edge;
  c.fillRect(0, 0, W, H);
  if (s.fold) {
    bar(c, 0, H / 2 - 0.12 * u, W, 0.24 * u, "rgba(255,255,255,0.55)");
    bar(c, 0, H / 2 + 0.12 * u, W, 0.3 * u, "rgba(0,0,0,0.1)");
    bar(c, W / 2 - 0.12 * u, 0, 0.24 * u, H, "rgba(255,255,255,0.45)");
    bar(c, W / 2 + 0.12 * u, 0, 0.3 * u, H, "rgba(0,0,0,0.08)");
  }
};

/** Paint one sheet's artwork. Fonts must already be loaded. */
export const paintSheet = (
  sheet: Sheet,
  width: number,
  seed: number,
): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((width * sheet.h) / sheet.w);
  const c = canvas.getContext("2d");
  if (!c) return canvas;
  const job: Job = {
    c,
    W: canvas.width,
    H: canvas.height,
    u: canvas.width / 100,
    s: sheet,
    rand: seeded(seed),
  };
  bar(c, 0, 0, job.W, job.H, sheet.paper);
  PAINTERS[sheet.layout](job);
  finish(job);
  return canvas;
};
