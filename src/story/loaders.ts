import type { ChapterId } from "./chapters";

/**
 * The only place the three scenes are imported. The route wrappers and the
 * prefetch share these, so both get the same chunk.
 */
export const loadLibrary = () => import("../pages/Library/Library");
export const loadWalk = () => import("../pages/Walk/Walk");
export const loadMap = () => import("../pages/SiteMap/SiteMap");

export const LOADERS: Record<ChapterId, () => Promise<unknown>> = {
  mind: loadLibrary,
  journey: loadWalk,
  map: loadMap,
};

/** Start fetching a chapter's scene; failures are left to the route. */
export const prefetch = (id: ChapterId): void => {
  LOADERS[id]().catch(() => undefined);
};
