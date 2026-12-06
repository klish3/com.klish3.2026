import { Link, useLocation } from "react-router-dom";
import "@fontsource-variable/jetbrains-mono";
import { LABEL } from "../../story/styles";
import { ThemeToggle } from "../ThemeToggle";

const ITEMS = [
  { to: "/", label: "Story" },
  { to: "/map", label: "Map" },
  { to: "/scribbles", label: "Scribbles" },
  { to: "/vibes", label: "Vibes" },
  { to: "/resume", label: "Resume" },
] as const;

export const Nav = () => {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Primary"
      className="flex flex-wrap items-center justify-end gap-1 sm:gap-2"
    >
      {ITEMS.map((item) => {
        const active =
          item.to === "/"
            ? pathname === "/"
            : pathname === item.to || pathname.startsWith(`${item.to}/`);
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? "page" : undefined}
            className={`${LABEL} whitespace-nowrap rounded-full px-3 py-2 transition-colors ${
              active
                ? "bg-stone-200/80 text-stone-900 dark:bg-stone-800 dark:text-stone-50"
                : "text-stone-600 hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
            }`}
          >
            {item.label}
          </Link>
        );
      })}

      <ThemeToggle />
    </nav>
  );
};
