import { useEffect } from "react";
import { CHAPTERS, type ChapterId } from "./chapters";
import { markFinished } from "./seen";
import { StoryLink } from "./StoryLink";
import { LABEL } from "./styles";

export interface HandOffTone {
  soft: string;
  solid: string;
  outline: string;
}

interface ChapterHandOffProps {
  /** The chapter that is ending. */
  from: ChapterId;
  kicker: string;
  title: string;
  body: string;
  next: string;
  tone: HandOffTone;
  /** A way back to the start of this chapter. */
  back?: { label: string; onClick: () => void };
  /** In a plain list: a section with a smaller heading, not the page's h1. */
  inline?: boolean;
}

/** The end of a chapter: what it was, and a button to the next one. */
export const ChapterHandOff = ({
  from,
  kicker,
  title,
  body,
  next,
  tone,
  back,
  inline = false,
}: ChapterHandOffProps) => {
  const to = CHAPTERS[from].next;
  useEffect(() => {
    if (!inline) markFinished(from);
  }, [from, inline]);
  const Heading = inline ? "h2" : "h1";
  return (
    <div>
      <p className={`${LABEL} ${tone.soft}`}>{kicker}</p>
      <Heading
        className={`mt-3 font-bold leading-[0.98] tracking-tight ${
          inline
            ? "text-3xl md:text-4xl"
            : "text-4xl sm:text-5xl md:text-6xl [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:text-3xl"
        }`}
      >
        {title}
      </Heading>
      <p
        className={`mt-3 max-w-xl text-lg ${tone.soft} md:text-xl [@media(max-height:520px)]:hidden`}
      >
        {body}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {to && (
          <StoryLink
            to={to}
            className={`${tone.solid} inline-flex items-center gap-2`}
          >
            <span data-handoff>{next}</span>
            <span aria-hidden="true">→</span>
          </StoryLink>
        )}
        {back && (
          <button
            type="button"
            data-ui
            onClick={back.onClick}
            className={tone.outline}
          >
            {back.label}
          </button>
        )}
      </div>
    </div>
  );
};
