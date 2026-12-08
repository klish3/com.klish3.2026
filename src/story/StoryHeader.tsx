import type { MouseEvent as ReactMouseEvent } from "react";
import { Link } from "react-router-dom";
import { ThemeToggle } from "../components/ThemeToggle";
import { ChapterProgress } from "./ChapterProgress";
import type { ChapterId } from "./chapters";
import { LABEL } from "./styles";

type HeaderTone = "adaptive" | "dark" | "map";

interface StoryHeaderProps {
  chapter: ChapterId;
  tone: HeaderTone;
  navLabel: string;
  onBrandClick?: (event: ReactMouseEvent<HTMLAnchorElement>) => void;
  onIndex?: () => void;
}

const CHIP_TONES: Record<HeaderTone, string> = {
  adaptive:
    "text-neutral-900/80 hover:bg-neutral-900/10 hover:text-neutral-900 dark:text-white/80 dark:hover:bg-white/15 dark:hover:text-white",
  dark: "text-white/80 hover:bg-white/15 hover:text-white",
  map: "text-[var(--mute)] hover:bg-[var(--line)] hover:text-[var(--ink)]",
};

/** Shared top navigation bar across all three 3D story chapters. */
export const StoryHeader = ({
  chapter,
  tone,
  navLabel,
  onBrandClick,
  onIndex,
}: StoryHeaderProps) => {
  const toneClass = CHIP_TONES[tone];
  const chipClass = `${LABEL} whitespace-nowrap rounded-full px-3 py-2 transition-colors ${toneClass}`;

  return (
    <header className="absolute inset-x-0 top-0 z-30 grid grid-cols-[1fr_auto] items-center gap-4 p-5 md:grid-cols-[1fr_auto_1fr] md:p-8">
      <Link
        to="/"
        data-ui
        onClick={onBrandClick}
        className="justify-self-start whitespace-nowrap text-sm font-bold tracking-tight transition-opacity hover:opacity-80"
      >
        Tawanda Kanyangarara
      </Link>

      <ChapterProgress
        current={chapter}
        className="hidden justify-self-center md:block"
      />

      <nav
        data-ui
        aria-label={navLabel}
        className="flex items-center gap-1 justify-self-end sm:gap-2"
      >
        {onIndex && (
          <button type="button" onClick={onIndex} className={chipClass}>
            Index
          </button>
        )}
        <Link to="/resume" className={chipClass}>
          Resume
        </Link>
        <ThemeToggle className={toneClass} />
      </nav>
    </header>
  );
};
