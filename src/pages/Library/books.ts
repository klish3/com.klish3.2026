import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { getAllPosts, type Post } from "../../lib/postLoader";
import type { BuildId } from "./engine/world";

export interface Block {
  kind: "heading" | "text" | "item";
  text: string;
}

export interface Book {
  slug: string;
  /** Place in order of publication, oldest first, counted from 1. */
  number: number;
  title: string;
  /** The title up to its first colon or dash. */
  head: string;
  /** The rest of the title, or an empty string. */
  sub: string;
  author: string;
  category: string;
  /** Written out, as in "28 April 2024". */
  date: string;
  year: string;
  excerpt: string;
  build: BuildId;
  cloth: string;
  ink: string;
  accent: string;
  /** Section headings, in order. */
  headings: ReadonlyArray<string>;
  /** The post's own words, in order, for the printed pages. */
  blocks: ReadonlyArray<Block>;
  quote: string;
}

interface Cloth {
  cloth: string;
  ink: string;
  accent: string;
}

/** Cover colours, handed out in order of publication. */
const CLOTHS: ReadonlyArray<Cloth> = [
  { cloth: "#1f3a5f", ink: "#f2ead8", accent: "#e0b354" },
  { cloth: "#7a2e2a", ink: "#f4e9dc", accent: "#e8c9a0" },
  { cloth: "#e9e2d0", ink: "#1c1b19", accent: "#c8472f" },
  { cloth: "#24493f", ink: "#efe8d6", accent: "#d9a441" },
  { cloth: "#d7a531", ink: "#1d1a14", accent: "#7a2e2a" },
  { cloth: "#2b2b2e", ink: "#ece7dc", accent: "#ef6a4a" },
  { cloth: "#c9583a", ink: "#fff5e6", accent: "#2a211c" },
  { cloth: "#4a3a63", ink: "#f0e8f2", accent: "#e3b6c4" },
  { cloth: "#b9c7c9", ink: "#17272b", accent: "#c8472f" },
  { cloth: "#2f55e6", ink: "#ffffff", accent: "#ffd66b" },
  { cloth: "#ddd3c2", ink: "#2c2a26", accent: "#2f55e6" },
  { cloth: "#5c6b4a", ink: "#f1ecd9", accent: "#f0c36a" },
];

/**
 * A line to set large in each book. Every one must appear word for word in
 * its post; a line that no longer does is ignored and one is chosen from
 * the post instead.
 */
const QUOTES: Record<string, string> = {
  "01-ai-claims-triage-ui":
    "Anything short of this is not done. Ship when the list is green.",
  "02-ai-dev-workflow-showcase": "Do not ship until the list is green.",
  "03-fraud-signal-dashboard": "Ship when green. Not before.",
  "agentic-coding":
    "We are moving away from writing every line of code manually. Instead, we are becoming orchestrators of intent.",
  "boxing-in-the-llm": "Soft overrides are a habituation trap.",
  "building-resilient-insurance-systems-with-event-driven-architecture-5":
    "Every event type carries an ongoing cost",
  "feedback-vacuum":
    "The work becomes invisible. And then you become invisible.",
  "from-standups-to-strategy":
    "The life of a Technical Lead is often a juggling act: people, process, and technology all demand care and attention.",
  "learning-in-quiet":
    "Would I make the same choice again if I had to defend it to the smartest people I know?",
  "modernising-an-enterprise-front-end":
    "Modernising an enterprise front-end is a journey with no true finish line",
  "uniting-the-frontend": "How can we do our work better, together?",
};

/**
 * Text that stays off the printed pages: figures given as percentages and
 * company names.
 */
const HELD_BACK: ReadonlyArray<RegExp> = [/\d\s?%/, /esure/i, /sheilas/i];

const printable = (text: string): boolean =>
  !HELD_BACK.some((pattern) => pattern.test(text));

const tidy = (text: string | null): string =>
  (text ?? "").replace(/\s+/g, " ").trim();

interface Reading {
  blocks: Block[];
  headings: string[];
}

/** Render a post off-screen and read its words back out of the result. */
const readPost = (post: Post): Reading => {
  const reading: Reading = { blocks: [], headings: [] };
  if (typeof document === "undefined") return reading;
  const holder = document.createElement("div");
  const root = createRoot(holder, {
    onUncaughtError: () => undefined,
    onCaughtError: () => undefined,
  });
  try {
    flushSync(() => root.render(createElement(post.Component)));
    for (const element of holder.querySelectorAll("h2, h3, p, li")) {
      // A paragraph inside a list item is read with its item.
      if (element.parentElement?.closest("li")) continue;
      const text = tidy(element.textContent);
      if (text.length < 2 || !printable(text)) continue;
      const tag = element.tagName;
      if (tag === "H2" || tag === "H3") {
        reading.blocks.push({ kind: "heading", text });
        if (tag === "H2") reading.headings.push(text);
      } else {
        reading.blocks.push({ kind: tag === "LI" ? "item" : "text", text });
      }
    }
  } catch {
    reading.blocks = [];
    reading.headings = [];
  } finally {
    root.unmount();
  }
  return reading;
};

const firstSentence = (text: string): string => {
  const end = text.search(/[.!?](\s|$)/);
  return end < 0 ? text : text.slice(0, end + 1);
};

const chooseQuote = (
  slug: string,
  blocks: ReadonlyArray<Block>,
  excerpt: string,
): string => {
  const chosen = QUOTES[slug];
  if (chosen) {
    if (blocks.some((block) => block.text.includes(chosen))) return chosen;
    if (import.meta.env.DEV) {
      console.warn(`Library: the quote for "${slug}" is not in the post.`);
    }
  }
  const short = blocks
    .filter(
      (block) =>
        block.kind === "text" &&
        block.text.length >= 28 &&
        block.text.length <= 130 &&
        /[.!?]$/.test(block.text),
    )
    .sort((a, b) => a.text.length - b.text.length);
  if (short.length > 0) return short[0].text;
  const opening = blocks.find((block) => block.kind === "text");
  return firstSentence(opening?.text ?? excerpt);
};

const splitTitle = (title: string): [string, string] => {
  const parts = title.match(/^(.+?)(?::\s+|\s+[–—-]\s+)(.+)$/);
  return parts ? [parts[1], parts[2]] : [title, ""];
};

const writtenDate = (date: string): string => {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const chooseBuild = (post: Post, blocks: ReadonlyArray<Block>): BuildId => {
  if (/project/i.test(post.category)) return "magazine";
  const letters = blocks.reduce((sum, block) => sum + block.text.length, 0);
  return letters > 7000 ? "hard" : "soft";
};

const buildBooks = (): Book[] => {
  const posts = getAllPosts();
  // Oldest first, to number the books and hand out their colours.
  // Posts sharing a date fall back to their slugs, so the order never shifts.
  const byAge = [...posts].sort(
    (a, b) =>
      new Date(a.date).getTime() - new Date(b.date).getTime() ||
      a.slug.localeCompare(b.slug),
  );
  return byAge.map((post, order) => {
    const { blocks, headings } = readPost(post);
    const [head, sub] = splitTitle(post.title);
    const summary = tidy(post.excerpt.replace(/\*\*/g, ""));
    const opening = blocks.find((block) => block.kind === "text");
    const excerpt = printable(summary)
      ? summary
      : firstSentence(opening?.text ?? "");
    return {
      slug: post.slug,
      number: order + 1,
      title: post.title,
      head,
      sub,
      author: post.author,
      category: post.category,
      date: writtenDate(post.date),
      year: post.date.slice(0, 4),
      excerpt,
      build: chooseBuild(post, blocks),
      ...CLOTHS[order % CLOTHS.length],
      headings,
      blocks,
      quote: chooseQuote(post.slug, blocks, excerpt),
    };
  });
};

/**
 * One book for each Scribbles post, oldest first. Built once, when this
 * file is first loaded, by reading the posts themselves, so a new post
 * becomes a book with no further work.
 */
export const BOOKS: ReadonlyArray<Book> = buildBooks();
