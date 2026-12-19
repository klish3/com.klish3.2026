import "@fontsource-variable/jetbrains-mono";
import { Backpack } from "lucide-react";

export const Nav = () => {
  return (
    <nav
      aria-label="Primary"
      className="flex flex-wrap items-center justify-end gap-1 sm:gap-2"
    >
      <Backpack onClick={() => window.history.back()} />
    </nav>
  );
};
