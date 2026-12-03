import { Link } from "react-router-dom";
import { ThemeToggle } from "../ThemeToggle";

export const Nav = () => {
  return (
    <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-stone-500 dark:text-stone-400 sm:gap-x-6">
      {/* <Link
        to="/hacks"
        className="transition-colors hover:text-stone-900 dark:hover:text-stone-100"
      >
        Hacks
      </Link> */}
      <Link
        to="/walk"
        className="transition-colors hover:text-stone-900 dark:hover:text-stone-100"
      >
        Walk
      </Link>
      <Link
        to="/map"
        className="transition-colors hover:text-stone-900 dark:hover:text-stone-100"
      >
        Map
      </Link>
      <Link
        to="/library"
        className="transition-colors hover:text-stone-900 dark:hover:text-stone-100"
      >
        Library
      </Link>
      <Link
        to="/vibes"
        className="transition-colors hover:text-stone-900 dark:hover:text-stone-100"
      >
        Vibes
      </Link>
      <Link
        to="/scribbles"
        className="transition-colors hover:text-stone-900 dark:hover:text-stone-100"
      >
        Scribbles
      </Link>

      <ThemeToggle />
    </nav>
  );
};
