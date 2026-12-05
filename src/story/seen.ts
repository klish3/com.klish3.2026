import type { ChapterId } from "./chapters";

/** Per-tab memory of which chapters were opened and which were finished. */

const read = (key: string): boolean => {
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};

const write = (key: string): void => {
  try {
    window.sessionStorage.setItem(key, "1");
  } catch {
    // Storage blocked: the story still works, it just forgets.
  }
};

export const hasSeen = (id: ChapterId): boolean => read(`story:seen:${id}`);
export const markSeen = (id: ChapterId): void => write(`story:seen:${id}`);
export const hasFinished = (id: ChapterId): boolean =>
  read(`story:finished:${id}`);
export const markFinished = (id: ChapterId): void =>
  write(`story:finished:${id}`);
