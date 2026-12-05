import { Suspense, lazy } from "react";
import { loadMap } from "../../story/loaders";

// Fetched only when visited, so its fonts and scene stay out of the main bundle.
const LazySiteMap = lazy(() =>
  loadMap().then((module) => ({ default: module.SiteMap })),
);

export const SiteMapRoute = () => (
  <Suspense fallback={<div className="h-svh bg-stone-100 dark:bg-stone-950" />}>
    <LazySiteMap />
  </Suspense>
);
