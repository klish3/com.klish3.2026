/** Whether the stored or system preference asks for dark. */
export const prefersDark = (): boolean => {
  try {
    const stored = window.localStorage.getItem("theme");
    if (stored) return stored === "dark";
  } catch {
    // Storage blocked: fall back to the system setting.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
};

/**
 * Applies the 'dark' class before the first render, so nothing (the story's
 * veil in particular) paints in the wrong theme first.
 */
export const applyTheme = (): void => {
  document.documentElement.classList.toggle("dark", prefersDark());
};
