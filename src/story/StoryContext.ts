import { createContext, useContext } from "react";
import { CHAPTERS, type Chapter, type ChapterId } from "./chapters";

export interface Story {
  /** The chapter on screen, or the one being moved to. */
  chapter: Chapter;
  /** False while the veil covers the scene; scenes hold their openings until true. */
  revealed: boolean;
  /** True when the visitor came here through the story's own hand-off. */
  viaStory: boolean;
  /** Move to a chapter behind the veil. */
  go: (id: ChapterId) => void;
  /** A scene calls this once it can be shown. */
  markReady: (id: ChapterId) => void;
}

const FALLBACK: Story = {
  chapter: CHAPTERS.mind,
  revealed: true,
  viaStory: false,
  go: (id) => window.location.assign(CHAPTERS[id].path),
  markReady: () => undefined,
};

export const StoryContext = createContext<Story | null>(null);

/** The story around the current scene; outside the shell everything is shown at once. */
export const useStory = (): Story => useContext(StoryContext) ?? FALLBACK;
