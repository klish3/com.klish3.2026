import { useState } from "react";
import { Moon, Sun } from "lucide-react";

export const ThemeToggle = () => {
  // The class is set before the first render (see lib/theme.ts).
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark"),
  );

  const toggleTheme = () => {
    const next = !isDark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // Storage blocked: the choice lasts for this page only.
    }
    setIsDark(next);
  };

  return (
    <button
      onClick={toggleTheme}
      className="rounded-full p-2 text-stone-500 transition-colors hover:bg-stone-200 dark:text-stone-400 dark:hover:bg-stone-800"
      aria-label="Toggle Dark Mode"
    >
      {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
};
