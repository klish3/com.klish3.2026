/* eslint-disable @typescript-eslint/no-var-requires */
/* eslint-disable no-undef */
import flowbite from "flowbite/plugin";

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "node_modules/flowbite-react/lib/esm/**/*.js",
  ],
  theme: {
    extend: {
      keyframes: {
        "walk-in": {
          from: { opacity: "0", transform: "translateY(0.6rem)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "map-arrive": {
          from: { opacity: "0", transform: "scale(1.03)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "map-drive": {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(calc(171 * var(--m)))" },
        },
      },
      animation: {
        "walk-in": "walk-in 0.6s cubic-bezier(0.2, 0.7, 0.2, 1) both",
        "map-arrive": "map-arrive 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) both",
        "map-drive": "map-drive 26s linear infinite",
      },
    },
    screens: {
      sm: "640px",
      // => @media (min-width: 640px) { ... }

      md: "768px",
      // => @media (min-width: 768px) { ... }

      lg: "1024px",
      // => @media (min-width: 1024px) { ... }

      xl: "1280px",
      // => @media (min-width: 1280px) { ... }

      "2xl": "1536px",
      // => @media (min-width: 1536px) { ... }
    },
  },
  plugins: [
    flowbite,
    require("flowbite/plugin")({
      charts: true,
    }),
    require("@tailwindcss/typography"),
  ],
};
