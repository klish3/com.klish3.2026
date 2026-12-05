import { Suspense, lazy } from "react";
import { loadWalk } from "../../story/loaders";

// The walk brings three.js with it, so it is fetched only when visited.
const LazyWalk = lazy(() =>
  loadWalk().then((module) => ({ default: module.Walk })),
);

export const WalkRoute = () => (
  <Suspense fallback={<div className="h-svh bg-neutral-950" />}>
    <LazyWalk />
  </Suspense>
);
