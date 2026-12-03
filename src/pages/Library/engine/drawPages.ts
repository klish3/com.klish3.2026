import {
  DISPLAY,
  MONO,
  SANS,
  SERIF,
  applyType,
  bar,
  text,
  type Ctx,
  type Type,
} from "../../../lib/scene/canvasText";
import { seeded } from "../../../lib/scene/math";
import type { Book } from "../books";
import { ATLAS, PAGE, PAPER } from "./world";

/** Faces that must be loaded before anything is painted. */
export const LIBRARY_FONTS: ReadonlyArray<string> = [
  '500 32px "Space Grotesk Variable"',
  '700 32px "Space Grotesk Variable"',
  '500 32px "JetBrains Mono Variable"',
  '400 32px "Bebas Neue"',
  '400 32px "Newsreader Variable"',
  '600 32px "Newsreader Variable"',
  'italic 400 32px "Newsreader Variable"',
];

const INK = "#24211d";
const MUTED = "#80786c";
const RULE = "#cdc5b6";

const ASPECT = PAGE.h / PAGE.w;

const makeCanvas = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
};

const contextOf = (canvas: HTMLCanvasElement): Ctx => {
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Canvas 2D is not available");
  return c;
};

/** Perceived lightness of a hex colour, 0 to 1. */
const lightness = (hex: string): number => {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

/** A colour from the cover that is dark enough to print on paper. */
const printTone = (book: Book): string => {
  if (lightness(book.cloth) < 0.45) return book.cloth;
  if (lightness(book.accent) < 0.45) return book.accent;
  return INK;
};

const numeral = (book: Book): string => String(book.number).padStart(2, "0");

/** Break text into lines no wider than the given width, in the current type. */
const linesOf = (c: Ctx, value: string, maxWidth: number): string[] => {
  const lines: string[] = [];
  let line = "";
  for (const word of value.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
};

interface Setting {
  size: number;
  lines: string[];
}

/**
 * The largest size, stepping down from 'largest', at which the text sets in
 * the width within a number of lines without breaking a word.
 */
const setWithin = (
  c: Ctx,
  value: string,
  maxWidth: number,
  maxLines: number,
  largest: number,
  smallest: number,
  type: Omit<Type, "size">,
): Setting => {
  let size = largest;
  for (;;) {
    applyType(c, { ...type, size });
    const lines = linesOf(c, value, maxWidth);
    const fits =
      lines.length <= maxLines &&
      lines.every((line) => c.measureText(line).width <= maxWidth);
    if (fits || size <= smallest) {
      return { size, lines: lines.slice(0, maxLines) };
    }
    size = Math.max(smallest, size * 0.93);
  }
};

/** Draw lines one under another. Returns the baseline after the last. */
const stack = (
  c: Ctx,
  lines: ReadonlyArray<string>,
  x: number,
  y: number,
  leading: number,
  type: Type,
): number => {
  applyType(c, type);
  let cursor = y;
  for (const line of lines) {
    c.fillText(line, x, cursor);
    cursor += leading;
  }
  return cursor;
};

interface PageJob {
  c: Ctx;
  w: number;
  h: number;
  /** One hundredth of the page width: every measurement is in these. */
  u: number;
  book: Book;
  /** A left-hand page has its gutter on the right. */
  left: boolean;
  page: number;
}

interface Frame {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

const frameOf = ({ w, h, u, left }: PageJob): Frame => ({
  x0: (left ? 10 : 12) * u,
  x1: w - (left ? 12 : 10) * u,
  y0: 14 * u,
  y1: h - 13 * u,
});

/** Running head and page number, on the outer side of the page. */
const furniture = (job: PageJob): void => {
  const { c, h, u, book, left, page } = job;
  const frame = frameOf(job);
  const type: Type = {
    family: MONO,
    weight: 500,
    size: 1.9 * u,
    color: MUTED,
    tracking: 0.28 * u,
    align: left ? "left" : "right",
  };
  const x = left ? frame.x0 : frame.x1;
  const head = (left ? book.head : book.category).toUpperCase();
  applyType(c, type);
  const room = frame.x1 - frame.x0;
  let label = head;
  while (label.length > 4 && c.measureText(label).width > room) {
    label = `${label.slice(0, -2).trimEnd()}…`;
  }
  c.fillText(label, x, 8.4 * u);
  text(c, String(page + 1), x, h - 6.4 * u, type);
};

/** Where the running text has got to: which block, and which word of it. */
interface Cursor {
  block: number;
  word: number;
  /** The block that opened with a large capital, or -1 before there is one. */
  capBlock: number;
  /** Lines still to be set beside that capital. */
  capLines: number;
  capWidth: number;
}

/** Fill a page with the post's own text, carrying on from the cursor. */
const running = (job: PageJob, cursor: Cursor, opening: boolean): void => {
  const { c, u, book } = job;
  const frame = frameOf(job);
  const blocks = book.blocks;
  furniture(job);

  if (cursor.block >= blocks.length) {
    // The text has run out: a small mark stands in the middle of the page.
    c.save();
    c.translate((frame.x0 + frame.x1) / 2, (frame.y0 + frame.y1) / 2);
    c.rotate(Math.PI / 4);
    bar(c, -0.9 * u, -0.9 * u, 1.8 * u, 1.8 * u, printTone(book));
    c.restore();
    return;
  }

  const body: Type = { family: SERIF, weight: 400, size: 3.45 * u, color: INK };
  const heading: Type = {
    family: SANS,
    weight: 700,
    size: 3.05 * u,
    color: INK,
  };
  const leading = 5 * u;
  let y = frame.y0 + 2.6 * u;
  let top = true;

  if (opening) {
    text(c, book.category.toUpperCase(), frame.x0, y, {
      family: MONO,
      weight: 500,
      size: 2.1 * u,
      color: printTone(book),
      tracking: 0.3 * u,
    });
    y += 7.5 * u;
  }

  while (cursor.block < blocks.length) {
    const block = blocks[cursor.block];
    const isHeading = block.kind === "heading";
    const type = isHeading ? heading : body;
    const fresh = cursor.word === 0;
    if (fresh && !top) y += (isHeading ? 3.2 : 1.5) * u;
    // A heading is not left alone at the foot of a page.
    if (isHeading && fresh && y + leading * 2.5 > frame.y1) return;

    let words = block.text.split(" ");
    const hang = block.kind === "item" ? 3.2 * u : 0;

    // The first paragraph of the book opens with a large capital.
    if (opening && fresh && block.kind === "text" && cursor.capBlock < 0) {
      const cap: Type = {
        family: SERIF,
        weight: 600,
        size: 13.2 * u,
        color: printTone(book),
      };
      const capital = words[0].charAt(0);
      applyType(c, cap);
      cursor.capBlock = cursor.block;
      cursor.capWidth = c.measureText(capital).width + 1.2 * u;
      cursor.capLines = 2;
      c.fillText(capital, frame.x0, y + leading - 0.2 * u);
    }
    if (cursor.capBlock === cursor.block) {
      // The capital has already been drawn, so the first word starts after it.
      words = [words[0].slice(1), ...words.slice(1)];
      if (words[0] === "" && cursor.word === 0) cursor.word = 1;
    }
    top = false;

    if (block.kind === "item" && fresh) {
      text(c, "–", frame.x0, y, body);
    }

    applyType(c, type);
    const space = c.measureText(" ").width;
    while (cursor.word < words.length) {
      if (y > frame.y1) return;
      const inset = hang + (cursor.capLines > 0 ? cursor.capWidth : 0);
      const room = frame.x1 - frame.x0 - inset;
      const line: string[] = [];
      let width = 0;
      let end = cursor.word;
      while (end < words.length) {
        const wide = c.measureText(words[end]).width;
        const next = width + (line.length > 0 ? space : 0) + wide;
        if (line.length > 0 && next > room) break;
        line.push(words[end]);
        width = next;
        end++;
      }
      const last = end >= words.length;
      const gaps = line.length - 1;
      const slack = room - width;
      // Lines are set flush on both sides unless that would open them too far.
      const stretch =
        !last && !isHeading && gaps > 0 && slack / gaps < space * 1.6
          ? slack / gaps
          : 0;
      let x = frame.x0 + inset;
      for (const word of line) {
        c.fillText(word, x, y);
        x += c.measureText(word).width + space + stretch;
      }
      y += leading;
      cursor.word = end;
      if (cursor.capLines > 0) cursor.capLines--;
    }
    cursor.block++;
    cursor.word = 0;
    cursor.capLines = 0;
  }

  // The end of the post, if it fits inside the book.
  if (y + 2 * u < frame.y1) {
    bar(c, frame.x0, y + 1.2 * u, 1.6 * u, 1.6 * u, printTone(book));
  }
};

/** Inside the front cover: the cover's colour, with a small repeated mark. */
const endpaper = ({ c, w, h, u, book }: PageJob): void => {
  bar(c, 0, 0, w, h, book.cloth);
  c.fillStyle = book.ink;
  c.globalAlpha = 0.16;
  const stepX = 6 * u;
  const stepY = 5.2 * u;
  for (let row = 0; row * stepY < h + stepY; row++) {
    for (let column = 0; column * stepX < w + stepX; column++) {
      const x = column * stepX + (row % 2 === 0 ? 0 : stepX / 2);
      const y = row * stepY;
      c.beginPath();
      c.moveTo(x, y - 0.9 * u);
      c.lineTo(x + 0.9 * u, y);
      c.lineTo(x, y + 0.9 * u);
      c.lineTo(x - 0.9 * u, y);
      c.closePath();
      c.fill();
    }
  }
  c.globalAlpha = 1;
};

const halfTitle = (job: PageJob): void => {
  const { c, w, h, u, book } = job;
  const setting = setWithin(c, book.head, 66 * u, 4, 5.6 * u, 3.6 * u, {
    family: SERIF,
    italic: true,
    weight: 400,
    color: INK,
    align: "center",
  });
  stack(c, setting.lines, w / 2, h * 0.36, setting.size * 1.25, {
    family: SERIF,
    italic: true,
    weight: 400,
    size: setting.size,
    color: INK,
    align: "center",
  });
  text(c, "SCRIBBLES", w / 2, h - 13 * u, {
    family: MONO,
    weight: 500,
    size: 2 * u,
    color: MUTED,
    tracking: 0.5 * u,
    align: "center",
  });
};

/** A plate in the cover's colours carrying the book's number. */
const plate = ({ c, w, h, u, book }: PageJob): void => {
  const inset = 9 * u;
  bar(c, inset, inset, w - 2 * inset, h - 2 * inset, book.cloth);
  text(c, numeral(book), w / 2, h * 0.56, {
    family: DISPLAY,
    size: 46 * u,
    color: book.ink,
    align: "center",
  });
  bar(c, w / 2 - 6 * u, h * 0.62, 12 * u, 0.4 * u, book.accent);
  const label: Type = {
    family: MONO,
    weight: 500,
    size: 2.1 * u,
    color: book.ink,
    tracking: 0.35 * u,
    align: "center",
  };
  applyType(c, label);
  stack(
    c,
    linesOf(c, book.category.toUpperCase(), w - 2 * inset - 10 * u),
    w / 2,
    h * 0.69,
    3.4 * u,
    label,
  );
};

const titlePage = (job: PageJob): void => {
  const { c, h, u, book } = job;
  const frame = frameOf(job);
  const room = frame.x1 - frame.x0;
  const headType = { family: SERIF, weight: 600, color: INK };
  const head = setWithin(c, book.head, room, 5, 11 * u, 5.4 * u, headType);
  let y = frame.y0 + 6 * u + head.size * 0.6;
  y = stack(c, head.lines, frame.x0, y, head.size * 1.06, {
    ...headType,
    size: head.size,
  });
  if (book.sub) {
    const subType = {
      family: SERIF,
      italic: true,
      weight: 400,
      color: MUTED,
    };
    const sub = setWithin(c, book.sub, room, 6, 4.4 * u, 3.2 * u, subType);
    y += 1.5 * u;
    y = stack(c, sub.lines, frame.x0, y, sub.size * 1.28, {
      ...subType,
      size: sub.size,
    });
  }
  bar(c, frame.x0, y + 1.5 * u, 9 * u, 0.5 * u, printTone(book));

  const label: Type = {
    family: MONO,
    weight: 500,
    size: 2.1 * u,
    color: INK,
    tracking: 0.35 * u,
  };
  text(c, book.author.toUpperCase(), frame.x0, h - 20 * u, label);
  bar(c, frame.x0, h - 17.4 * u, room, 0.2 * u, RULE);
  text(c, "SCRIBBLES", frame.x0, h - 13 * u, { ...label, color: MUTED });
  text(c, book.year, frame.x1, h - 13 * u, {
    ...label,
    color: MUTED,
    align: "right",
  });
};

const contents = (job: PageJob): void => {
  const { c, u, book } = job;
  const frame = frameOf(job);
  furniture(job);
  const room = frame.x1 - frame.x0;
  let y = frame.y0 + 2.6 * u;
  text(c, "CONTENTS", frame.x0, y, {
    family: MONO,
    weight: 500,
    size: 2.1 * u,
    color: printTone(book),
    tracking: 0.3 * u,
  });
  y += 4 * u;
  bar(c, frame.x0, y, room, 0.2 * u, RULE);
  y += 7 * u;

  const entry: Type = { family: SERIF, weight: 400, size: 3.7 * u, color: INK };
  const count: Type = {
    family: MONO,
    weight: 500,
    size: 2.1 * u,
    color: MUTED,
  };
  // Headings that already carry their own numbers are left as written.
  const numbered = book.headings.every((item) => /^\d/.test(item));
  const indent = numbered ? 0 : 7 * u;
  for (let i = 0; i < book.headings.length; i++) {
    applyType(c, entry);
    const lines = linesOf(c, book.headings[i], room - indent);
    if (y + lines.length * 4.7 * u > frame.y1) break;
    if (!numbered) {
      text(c, String(i + 1).padStart(2, "0"), frame.x0, y, count);
    }
    y = stack(c, lines, frame.x0 + indent, y, 4.7 * u, entry) + 2.3 * u;
  }
};

const pullQuote = (job: PageJob): void => {
  const { c, u, book } = job;
  const frame = frameOf(job);
  furniture(job);
  const tone = printTone(book);
  const room = frame.x1 - frame.x0;
  const type = { family: SERIF, italic: true, weight: 400, color: INK };
  const setting = setWithin(c, book.quote, room, 9, 8.4 * u, 4.2 * u, type);
  const leading = setting.size * 1.22;
  const height = setting.lines.length * leading;
  let y = (frame.y0 + frame.y1) / 2 - height / 2 + setting.size * 0.5;
  bar(c, frame.x0, y - setting.size - 5 * u, 9 * u, 0.6 * u, tone);
  y = stack(c, setting.lines, frame.x0, y, leading, {
    ...type,
    size: setting.size,
  });
  bar(c, frame.x0, y - leading + 5 * u, 9 * u, 0.6 * u, tone);
};

const colophon = (job: PageJob): void => {
  const { c, w, h, u, book } = job;
  const label: Type = {
    family: MONO,
    weight: 500,
    size: 2 * u,
    color: MUTED,
    tracking: 0.3 * u,
    align: "center",
  };
  let y = h * 0.56;
  text(c, `SCRIBBLES  NO. ${numeral(book)}`, w / 2, y, {
    ...label,
    color: printTone(book),
  });
  y += 6 * u;
  const titleType: Type = {
    family: SERIF,
    italic: true,
    weight: 400,
    size: 3.3 * u,
    color: INK,
    align: "center",
  };
  applyType(c, titleType);
  y = stack(c, linesOf(c, book.title, 62 * u), w / 2, y, 4.4 * u, titleType);
  y += 2.4 * u;
  bar(c, w / 2 - 4 * u, y - 2.6 * u, 8 * u, 0.2 * u, RULE);
  y += 2.6 * u;
  applyType(c, label);
  const details = [
    book.category.toUpperCase(),
    book.date.toUpperCase(),
    "SET IN NEWSREADER AND SPACE GROTESK",
    "THE WHOLE POST IS ON THE SITE, UNDER SCRIBBLES",
  ];
  for (const detail of details) {
    y = stack(c, linesOf(c, detail, 66 * u), w / 2, y, 3.4 * u, label);
    y += 0.8 * u;
  }
};

/**
 * Paint a book's twelve pages into one canvas, four across and three down.
 * Page 0 is the inside of the front cover; odd pages are right-hand ones.
 */
export const paintAtlas = (
  book: Book,
  cellWidth: number,
): HTMLCanvasElement => {
  const w = Math.round(cellWidth);
  const h = Math.round(cellWidth * ASPECT);
  const canvas = makeCanvas(w * ATLAS.cols, h * ATLAS.rows);
  const c = contextOf(canvas);
  bar(c, 0, 0, canvas.width, canvas.height, PAPER);
  const cursor: Cursor = {
    block: 0,
    word: 0,
    capBlock: -1,
    capLines: 0,
    capWidth: 0,
  };
  const total = ATLAS.cols * ATLAS.rows;
  for (let page = 0; page < total; page++) {
    const job: PageJob = {
      c,
      w,
      h,
      u: w / 100,
      book,
      left: page % 2 === 0,
      page,
    };
    c.save();
    c.translate((page % ATLAS.cols) * w, Math.floor(page / ATLAS.cols) * h);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    if (page === 0) endpaper(job);
    else if (page === 1) halfTitle(job);
    else if (page === 2) plate(job);
    else if (page === 3) titlePage(job);
    else if (page === 4) contents(job);
    else if (page === 8) pullQuote(job);
    else if (page === total - 1) colophon(job);
    else running(job, cursor, page === 5);
    c.restore();
  }
  return canvas;
};

/** Fine crossed lines that read as woven cloth. */
const weave = (c: Ctx, w: number, h: number): void => {
  c.globalAlpha = 0.06;
  c.fillStyle = "#000000";
  for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
  c.fillStyle = "#ffffff";
  for (let x = 0; x < w; x += 3) c.fillRect(x, 0, 1, h);
  c.globalAlpha = 1;
};

const hardFront = (c: Ctx, w: number, h: number, book: Book): void => {
  const u = w / 100;
  weave(c, w, h);
  c.strokeStyle = book.accent;
  c.lineWidth = 0.5 * u;
  c.strokeRect(6 * u, 6 * u, w - 12 * u, h - 12 * u);
  c.lineWidth = 0.18 * u;
  c.strokeRect(7.6 * u, 7.6 * u, w - 15.2 * u, h - 15.2 * u);

  const headType = {
    family: SERIF,
    weight: 600,
    color: book.ink,
    align: "center" as const,
  };
  const head = setWithin(c, book.head, 72 * u, 5, 11.5 * u, 6 * u, headType);
  let y = h * 0.2 + head.size * 0.7;
  y = stack(c, head.lines, w / 2, y, head.size * 1.08, {
    ...headType,
    size: head.size,
  });
  if (book.sub) {
    const subType = {
      family: SANS,
      weight: 500,
      color: book.ink,
      align: "center" as const,
    };
    const sub = setWithin(c, book.sub, 66 * u, 5, 3.6 * u, 2.6 * u, subType);
    c.globalAlpha = 0.85;
    stack(c, sub.lines, w / 2, y + 1.5 * u, sub.size * 1.36, {
      ...subType,
      size: sub.size,
    });
    c.globalAlpha = 1;
  }

  const cy = h * 0.76;
  c.strokeStyle = book.accent;
  c.lineWidth = 0.35 * u;
  c.beginPath();
  c.arc(w / 2, cy, 7.2 * u, 0, Math.PI * 2);
  c.stroke();
  text(c, numeral(book), w / 2, cy + 3.3 * u, {
    family: DISPLAY,
    size: 9.4 * u,
    color: book.accent,
    align: "center",
  });
  text(c, book.author.toUpperCase(), w / 2, h - 13 * u, {
    family: MONO,
    weight: 500,
    size: 2.5 * u,
    color: book.ink,
    tracking: 0.55 * u,
    align: "center",
  });
};

const softFront = (c: Ctx, w: number, h: number, book: Book): void => {
  const u = w / 100;
  const band = h * 0.15;
  bar(c, 0, 0, 2.4 * u, h - band, book.accent);
  const label: Type = {
    family: MONO,
    weight: 500,
    size: 2.5 * u,
    color: book.ink,
    tracking: 0.4 * u,
  };
  text(c, "SCRIBBLES", 9 * u, 11 * u, label);
  text(c, `NO. ${numeral(book)}`, w - 8 * u, 11 * u, {
    ...label,
    align: "right",
  });

  const headType = { family: SANS, weight: 700, color: book.ink };
  const head = setWithin(c, book.head, 82 * u, 5, 13 * u, 6.4 * u, headType);
  let y = h * 0.24 + head.size * 0.7;
  y = stack(c, head.lines, 9 * u, y, head.size * 1.02, {
    ...headType,
    size: head.size,
  });
  if (book.sub) {
    const subType = {
      family: SERIF,
      italic: true,
      weight: 400,
      color: book.ink,
    };
    const sub = setWithin(c, book.sub, 78 * u, 6, 4.6 * u, 3.2 * u, subType);
    stack(c, sub.lines, 9 * u, y + 2 * u, sub.size * 1.26, {
      ...subType,
      size: sub.size,
    });
  }

  bar(c, 0, h - band, w, band, book.ink);
  const foot: Type = {
    family: MONO,
    weight: 500,
    size: 2.4 * u,
    color: book.cloth,
    tracking: 0.4 * u,
  };
  text(c, book.author.toUpperCase(), 9 * u, h - band / 2 + 0.9 * u, foot);
  applyType(c, { ...foot, align: "right" });
  let category = book.category.toUpperCase();
  while (category.length > 4 && c.measureText(category).width > 46 * u) {
    category = `${category.slice(0, -2).trimEnd()}…`;
  }
  c.fillText(category, w - 8 * u, h - band / 2 + 0.9 * u);
};

const magazineFront = (c: Ctx, w: number, h: number, book: Book): void => {
  const u = w / 100;
  applyType(c, { family: DISPLAY, size: 100, color: book.ink });
  const mast = Math.min(
    30 * u,
    (100 * 84 * u) / c.measureText("SCRIBBLES").width,
  );
  text(c, "SCRIBBLES", 8 * u, 8 * u + mast * 0.74, {
    family: DISPLAY,
    size: mast,
    color: book.ink,
  });
  let y = 8 * u + mast * 0.74 + 4.4 * u;
  bar(c, 8 * u, y - 2.4 * u, 84 * u, 0.5 * u, book.ink);
  const label: Type = {
    family: MONO,
    weight: 500,
    size: 2.3 * u,
    color: book.ink,
    tracking: 0.3 * u,
  };
  y += 2.4 * u;
  text(c, book.category.toUpperCase(), 8 * u, y, label);
  text(c, book.date.toUpperCase(), w - 8 * u, y, { ...label, align: "right" });

  y = h * 0.47;
  const big = book.head.toUpperCase();
  applyType(c, { family: DISPLAY, size: 100, color: book.accent });
  const bigSize = Math.min(21 * u, (100 * 84 * u) / c.measureText(big).width);
  text(c, big, 8 * u, y, {
    family: DISPLAY,
    size: bigSize,
    color: book.accent,
  });
  if (book.sub) {
    const subType = { family: SANS, weight: 700, color: book.ink };
    const sub = setWithin(c, book.sub, 84 * u, 4, 7.4 * u, 4.4 * u, subType);
    y = stack(c, sub.lines, 8 * u, y + 3 * u + sub.size, sub.size * 1.08, {
      ...subType,
      size: sub.size,
    });
  }

  // The first few headings, as cover lines.
  let line = h - 9 * u;
  const lines = book.headings.slice(0, 4).reverse();
  for (const item of lines) {
    applyType(c, label);
    let shown = item.toUpperCase();
    while (shown.length > 4 && c.measureText(shown).width > 80 * u) {
      shown = `${shown.slice(0, -2).trimEnd()}…`;
    }
    c.fillText(shown, 8 * u, line);
    line -= 4.2 * u;
  }
  bar(c, 8 * u, line - 0.4 * u, 84 * u, 0.25 * u, book.ink);
};

/** The front cover, in one of three layouts to suit the build. */
export const paintFront = (
  canvas: HTMLCanvasElement,
  book: Book,
): HTMLCanvasElement => {
  const c = contextOf(canvas);
  const { width: w, height: h } = canvas;
  bar(c, 0, 0, w, h, book.cloth);
  if (book.build === "hard") hardFront(c, w, h, book);
  else if (book.build === "soft") softFront(c, w, h, book);
  else magazineFront(c, w, h, book);
  return canvas;
};

/** The back cover: the post's own summary. */
export const paintBack = (
  canvas: HTMLCanvasElement,
  book: Book,
  blurb: string,
): HTMLCanvasElement => {
  const c = contextOf(canvas);
  const { width: w, height: h } = canvas;
  const u = w / 100;
  bar(c, 0, 0, w, h, book.cloth);
  if (book.build === "hard") weave(c, w, h);
  const type = { family: SERIF, weight: 400, color: book.ink };
  const setting = setWithin(c, blurb, 76 * u, 15, 4.2 * u, 3 * u, type);
  stack(c, setting.lines, 12 * u, 20 * u, setting.size * 1.38, {
    ...type,
    size: setting.size,
  });
  const label: Type = {
    family: MONO,
    weight: 500,
    size: 2.3 * u,
    color: book.ink,
    tracking: 0.4 * u,
  };
  bar(c, 12 * u, h - 20 * u, 76 * u, 0.25 * u, book.accent);
  text(c, `SCRIBBLES  NO. ${numeral(book)}`, 12 * u, h - 14 * u, label);
  text(c, book.year, w - 12 * u, h - 14 * u, { ...label, align: "right" });
  return canvas;
};

/** The spine, with the title running from head to foot. */
export const paintSpine = (
  canvas: HTMLCanvasElement,
  book: Book,
): HTMLCanvasElement => {
  const c = contextOf(canvas);
  const { width: w, height: h } = canvas;
  bar(c, 0, 0, w, h, book.cloth);
  if (book.build === "hard") weave(c, w, h);
  if (w < 14) return canvas;
  const size = Math.min(w * 0.46, h * 0.045);
  const type: Type = {
    family: book.build === "hard" ? SERIF : SANS,
    weight: book.build === "hard" ? 600 : 700,
    size,
    color: book.ink,
    baseline: "middle",
  };
  applyType(c, type);
  let label = book.head;
  while (label.length > 4 && c.measureText(label).width > h * 0.66) {
    label = `${label.slice(0, -2).trimEnd()}…`;
  }
  c.save();
  c.translate(w / 2, h * 0.08);
  c.rotate(Math.PI / 2);
  c.fillText(label, 0, 0);
  c.restore();
  if (w >= 28) {
    bar(c, w * 0.2, h * 0.86, w * 0.6, Math.max(1, h * 0.003), book.accent);
    text(c, numeral(book), w / 2, h * 0.92, {
      family: DISPLAY,
      size: Math.min(w * 0.5, h * 0.05),
      color: book.accent,
      align: "center",
    });
  }
  return canvas;
};

/** A blank canvas of the right size for a cover, in the cover's colour. */
export const blankCover = (
  width: number,
  height: number,
  colour: string,
): HTMLCanvasElement => {
  const canvas = makeCanvas(width, height);
  bar(contextOf(canvas), 0, 0, canvas.width, canvas.height, colour);
  return canvas;
};

/** The cut edges of a block of pages: fine lines of slightly uneven tone. */
export const paintEdges = (): HTMLCanvasElement => {
  const canvas = makeCanvas(96, 8);
  const c = contextOf(canvas);
  bar(c, 0, 0, canvas.width, canvas.height, PAPER);
  const random = seeded(4127);
  for (let x = 0; x < canvas.width; x++) {
    const shade = random();
    c.fillStyle = `rgba(60, 48, 32, ${(0.04 + shade * 0.22).toFixed(3)})`;
    if (shade > 0.35) c.fillRect(x, 0, 1, canvas.height);
  }
  return canvas;
};

/**
 * Loose leaves: one canvas of single pages, each built from a book's own
 * number, title or chosen line.
 */
export const paintLeaves = (
  books: ReadonlyArray<Book>,
  cellWidth: number,
  columns: number,
  rows: number,
): HTMLCanvasElement => {
  const w = Math.round(cellWidth);
  const h = Math.round(cellWidth * ASPECT);
  const canvas = makeCanvas(w * columns, h * rows);
  const c = contextOf(canvas);
  bar(c, 0, 0, canvas.width, canvas.height, PAPER);
  if (books.length === 0) return canvas;
  const u = w / 100;
  for (let cell = 0; cell < columns * rows; cell++) {
    const book = books[cell % books.length];
    c.save();
    c.translate((cell % columns) * w, Math.floor(cell / columns) * h);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    const kind = cell % 3;
    if (kind === 0) {
      bar(c, 0, 0, w, h, book.cloth);
      text(c, numeral(book), w / 2, h * 0.62, {
        family: DISPLAY,
        size: 70 * u,
        color: book.ink,
        align: "center",
      });
    } else if (kind === 1) {
      const type = { family: SERIF, weight: 600, color: INK };
      const head = setWithin(c, book.head, 76 * u, 6, 15 * u, 8 * u, type);
      stack(c, head.lines, 12 * u, 26 * u, head.size * 1.06, {
        ...type,
        size: head.size,
      });
      bar(c, 12 * u, h - 22 * u, 20 * u, 1 * u, printTone(book));
    } else {
      const type = { family: SERIF, italic: true, weight: 400, color: INK };
      const line = setWithin(c, book.quote, 76 * u, 9, 11 * u, 6 * u, type);
      bar(c, 12 * u, 16 * u, 16 * u, 1 * u, printTone(book));
      stack(c, line.lines, 12 * u, 32 * u, line.size * 1.2, {
        ...type,
        size: line.size,
      });
    }
    c.restore();
  }
  return canvas;
};
