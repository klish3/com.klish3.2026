import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ThemeToggle } from "../components/ThemeToggle";
import { ChapterHandOff, type HandOffTone } from "./ChapterHandOff";
import { ChapterProgress } from "./ChapterProgress";
import { useStory } from "./StoryContext";
import type { ChapterId } from "./chapters";
import { LABEL, SANS } from "./styles";

interface PlainChapterProps {
  chapter: ChapterId;
  /** Background and ink of the page. */
  className: string;
  tone: HandOffTone & { rule: string };
  kicker: string;
  title: string;
  body: string;
  /** The chapter's items, as list entries. */
  children: ReactNode;
  end: {
    kicker: string;
    title: string;
    body: string;
    next: string;
  };
}

/**
 * A chapter without its scene, for when WebGL is unavailable. The story
 * still reads end to end: the same heading, every item, and the hand-off.
 */
export const PlainChapter = ({
  chapter,
  className,
  tone,
  kicker,
  title,
  body,
  children,
  end,
}: PlainChapterProps) => {
  const { markReady } = useStory();
  useEffect(() => markReady(chapter), [chapter, markReady]);
  return (
    <main className={`${SANS} min-h-svh px-5 py-10 md:px-10 ${className}`}>
      <a
        href="#chapter-items"
        className={`${LABEL} sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4`}
      >
        Skip to the list
      </a>
      <header className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="text-sm font-bold tracking-tight transition-opacity hover:opacity-80"
        >
          Tawanda Kanyangarara
        </Link>
        <ChapterProgress current={chapter} />
        <nav aria-label="Chapter" className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/resume"
            className={`${LABEL} whitespace-nowrap rounded-full px-3 py-2 ${tone.soft} transition-opacity hover:opacity-100`}
          >
            Resume
          </Link>
          <ThemeToggle />
        </nav>
      </header>
      <div className="mx-auto mt-10 max-w-3xl">
        <p className={`${LABEL} ${tone.soft}`}>{kicker}</p>
        <h1
          data-chapter-heading
          tabIndex={-1}
          className="mt-3 text-4xl font-bold tracking-tight outline-none md:text-5xl"
        >
          {title}
        </h1>
        <p className={`mt-3 max-w-xl text-lg ${tone.soft}`}>{body}</p>
      </div>
      <ol id="chapter-items" className="mx-auto mt-8 max-w-3xl">
        {children}
      </ol>
      <section className={`mx-auto mt-6 max-w-3xl border-t pt-10 ${tone.rule}`}>
        <ChapterHandOff from={chapter} tone={tone} inline {...end} />
      </section>
    </main>
  );
};
