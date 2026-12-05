import { Link } from "react-router-dom";
import { ThemeToggle } from "../ThemeToggle";

const LINK = "transition-colors hover:text-stone-900 dark:hover:text-stone-100";

export const Nav = () => {
  return (
    <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-stone-500 dark:text-stone-400 sm:gap-x-6">
      <Link to="/" className={LINK}>
        Story
      </Link>
      <Link to="/map" className={LINK}>
        Map
      </Link>
      <Link to="/scribbles" className={LINK}>
        Scribbles
      </Link>
      <Link to="/vibes" className={LINK}>
        Vibes
      </Link>

      <ThemeToggle />
    </nav>
  );
};
