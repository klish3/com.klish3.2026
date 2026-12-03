import { Suspense, lazy } from "react";

// The walk brings three.js with it, so it is fetched only when visited.
const LazyWalk = lazy(() =>
  import("./Walk").then((module) => ({ default: module.Walk })),
);

export const WalkRoute = () => (
  <Suspense fallback={<div className="h-svh bg-neutral-950" />}>
    <LazyWalk />
  </Suspense>
);
