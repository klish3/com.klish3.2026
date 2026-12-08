export type ChapterId = "mind" | "journey" | "map";

export interface Chapter {
  id: ChapterId;
  path: string;
  /** Shown above the title on the veil and in the progress list, or empty. */
  kicker: string;
  title: string;
  /** Short label for the progress list. */
  step: string;
  next: ChapterId | null;
  /** Tab title. */
  tab: string;
  /** Veil colour and ink, light and dark (literal classes for Tailwind). */
  veil: string;
}

export const CHAPTERS: Record<ChapterId, Chapter> = {
  mind: {
    id: "mind",
    path: "/",
    kicker: "Chapter one",
    title: "Thinking",
    step: "1 · Thinking",
    next: "journey",
    tab: "Thinking",
    veil: "bg-[#b7c0c8] text-neutral-900 dark:bg-[#0a0d11] dark:text-white",
  },
  journey: {
    id: "journey",
    path: "/walk",
    kicker: "Chapter two",
    title: "Journey",
    step: "2 · Journey",
    next: "map",
    tab: "Journey",
    veil: "bg-[#f3eee3] text-neutral-900 dark:bg-neutral-950 dark:text-white",
  },
  map: {
    id: "map",
    path: "/map",
    kicker: "Chapter three",
    title: "Site Map",
    step: "3 · Site Map",
    next: null,
    tab: "Site Map",
    veil: "bg-[#e6e3db] text-[#22231f] dark:bg-[#111210] dark:text-[#e9e6df]",
  },
};

export const ORDER: ReadonlyArray<ChapterId> = ["mind", "journey", "map"];

export const chapterForPath = (path: string): Chapter | null => {
  if (path === "/" || path === "/library" || path.startsWith("/library/")) {
    return CHAPTERS.mind;
  }
  if (path === "/walk" || path.startsWith("/walk/")) {
    return CHAPTERS.journey;
  }
  if (path === "/map" || path.startsWith("/map/")) {
    return CHAPTERS.map;
  }
  return null;
};
