# CLAUDE.md

This repo serves two purposes:

1. **Personal website** (`com.klish3.2024`): React + TypeScript + Vite portfolio with résumé, blog ("Scribbles") and side-project pages, hosted on Firebase.
2. **Career workspace**: Tawanda's CV evidence, achievements profile and job-search pipeline. Claude acts as his personal recruiting agency here.

## Career / recruiting agency

When the task is about jobs, CVs, cover letters, LinkedIn, interviews or the job search, **read `career/recruiting-agency.md` first and follow it**. It holds the mandate, candidate profile, scoring framework and working style.

Key files (all kept out of git via `.git/info/exclude`; never commit them):

| File | Use |
|---|---|
| `career/recruiting-agency.md` | Agency instructions and current candidate profile |
| `career/pipeline.md` | Pipeline tracker. Read at session start, update at session end |
| `achievements_profile.md` | Externally safe profile: summary, achievements, CV entries, STAR stories |
| `esure_work_history_2020-2026.md` | Full evidence log with internal detail. Facts only, never paste internals externally |
| `data/` | Raw GitHub/Jira exports behind the stats |
| linkedin.com/in/tawandakli | Source for official titles, dates, pre-esure history and certifications. Read via Chrome (`details/experience`, `details/certifications`) |

Rules:
- British English. Outcome-led, ATS-friendly, max 2-page CV.
- Never fabricate metrics, titles, dates or credentials. Resolve `[confirm]` markers with Tawanda rather than guessing.
- The older 40% / 60% / 35% / 100% metrics on the website and LinkedIn are unverified; don't reuse them until confirmed.
- Anthropic and LinkedIn Learning certificates are course completions; never present them as professional certifications.
- Confirm before any outreach is sent on Tawanda's behalf.

## Website

**Stack:** React 19, TypeScript (strict), Vite 6, React Router v6, Tailwind 3 + Flowbite React, `@tailwindcss/typography`, lucide-react, `@module-federation/vite`. Deployed to Firebase Hosting (`dist/`, SPA rewrites) via GitHub Actions on merge / PR.

**Commands:**
- `npm run dev`: dev server
- `npm run build`: `tsc -b && vite build`
- `npm run lint`: ESLint, max 0 warnings
- `npm run pretty` / `npm run lint:fix`: Prettier check / write (Tailwind class sorting)

No test framework is set up.

**Routes** (`src/main.tsx`; everything sits under `components/Root` for scroll restoration):

| Path | Component |
|---|---|
| `/` | Story chapter one, Mind: `pages/Library` (books, oldest first) |
| `/walk` | Story chapter two, Journey: `pages/Walk` |
| `/map` | Story epilogue: `pages/SiteMap` |
| `/library` | Redirects to `/` |
| `/k` | `pages/Resume/Pheonix.tsx` |
| `/s` | `pages/Resume` `Landing` (résumé sections) |
| `/i` | `components/Timeline` |
| `/l` | `pages/ComingSoon` |
| `/scribbles`, `/scribbles/:slug` | `pages/Scribbles` blog |
| `/hacks`, `/creator`, `/vibes` | side-project pages |

The three story routes are full-bleed and wrapped in `story/StoryShell` (the veil and title card between chapters, `useStory()` for `revealed` / `markReady` / `go`); the rest use `MainLayout` + `Flowbite`. All story copy is in `src/story/copy.ts`. The old landing page was retired.

**Résumé content** lives in `src/pages/Resume/` (`Header`, `Summary`, `Experience`, `Education`, `Certifications`, `Competencies`). It predates `achievements_profile.md`. When updating it, take facts from the profile and keep confidential detail out, since the site is public.

**Blog posts** are `.tsx` files in `src/pages/Scribbles/posts/` exporting a `meta` object and a default component. To convert a Markdown draft, follow `.skills/convert-md-to-blog.md` (native JSX, no `react-markdown`). Post loading is in `src/lib/postLoader.ts`.

**Conventions:**
- Components in `src/components/X/` or `src/pages/X/` with an `index.ts` barrel; PascalCase files; named `export const X = () => ...`.
- Tailwind utilities only, no CSS files; dark mode via Flowbite toggle.
- Strict TS: no `any`, no unused locals or params.
