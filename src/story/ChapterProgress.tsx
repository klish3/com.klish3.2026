import { CHAPTERS, ORDER, type ChapterId } from "./chapters";
import { StoryLink } from "./StoryLink";
import { LABEL } from "./styles";

interface ChapterProgressProps {
  current: ChapterId;
  className?: string;
}

/** Where this chapter sits in the story, with a link to each. */
export const ChapterProgress = ({
  current,
  className = "",
}: ChapterProgressProps) => (
  <nav aria-label="Story" data-ui className={className}>
    <ol className="flex items-center gap-1">
      {ORDER.map((id, index) => (
        <li key={id} className="flex items-center gap-1">
          {index > 0 && (
            <span aria-hidden="true" className="opacity-35">
              /
            </span>
          )}
          <StoryLink
            to={id}
            aria-current={id === current ? "step" : undefined}
            className={`${LABEL} whitespace-nowrap rounded-full px-2 py-1 transition-opacity hover:opacity-100 ${
              id === current ? "opacity-100" : "opacity-55"
            }`}
          >
            {CHAPTERS[id].step}
          </StoryLink>
        </li>
      ))}
    </ol>
  </nav>
);
