import type { MouseEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { CHAPTERS, type ChapterId } from "./chapters";
import { useStory } from "./StoryContext";

interface StoryLinkProps {
  to: ChapterId;
  className?: string;
  children: ReactNode;
  "aria-current"?: "step";
}

/**
 * A real link to a chapter. A plain left click goes through the veil;
 * a modified click (new tab, and so on) is left to the browser.
 */
export const StoryLink = ({
  to,
  className,
  children,
  ...rest
}: StoryLinkProps) => {
  const { go } = useStory();
  const onClick = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    go(to);
  };
  return (
    <Link
      to={CHAPTERS[to].path}
      onClick={onClick}
      className={className}
      data-ui
      {...rest}
    >
      {children}
    </Link>
  );
};
