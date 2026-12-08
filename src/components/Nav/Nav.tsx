import { Link, useLocation } from "react-router-dom";
import "@fontsource-variable/jetbrains-mono";
import { LABEL } from "../../story/styles";
import { ThemeToggle } from "../ThemeToggle";
import { Backpack } from "lucide-react";

const ITEMS = [
  { to: "/", label: "Story" },
  { to: "/map", label: "Map" },
] as const;

export const Nav = () => {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Primary"
      className="flex flex-wrap items-center justify-end gap-1 sm:gap-2"
    >
     
      <Backpack onClick={() => window.history.back()}/>

   
    </nav>
  );
};
