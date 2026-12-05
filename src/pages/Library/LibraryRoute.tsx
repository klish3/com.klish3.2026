import { Suspense, lazy } from "react";
import { loadLibrary } from "../../story/loaders";

// The library brings three.js with it, so it is fetched only when visited.
const LazyLibrary = lazy(() =>
  loadLibrary().then((module) => ({ default: module.Library })),
);

export const LibraryRoute = () => (
  <Suspense fallback={<div className="h-svh bg-[#b7c0c8] dark:bg-[#0a0d11]" />}>
    <LazyLibrary />
  </Suspense>
);
