/** World layout, in metres. The walk runs along -Z; +X is screen right. */

export const STEP = 1.8;

/** How far past the last sheet the end of the chapter lies, in sheets. */
export const OUTRO_SPAN = 1;
/** How far the camera walks on past the last sheet, in sheet steps. */
export const WALK_ON = 1.5;
/** How high the camera rises at the end of the chapter, in metres. */
export const RISE = 8;
export const ROAD_NEAR = -5.5 * STEP;
export const ROAD_FAR = -7.5 * STEP;
export const ROAD_DROP = 0.11;
export const KERB_WIDTH = 0.15;
export const KERB_RADIUS = 0.015;
export const HALF_WIDTH = 6;
export const MAX_SHADE_RECTS = 24;

/** Where the paving flags give way to block paving, in sheet steps. */
export const FLAGS_END = 2.5;

/** Implied street furniture that only exists as shadows. */
export const RAIL_X = -2.2;
export const CANOPY_HEIGHT = 5;
export const LAMP_POST = { x: -1.7, z: ROAD_FAR - 0.7, height: 5 };

/** An iron cover set into the far pavement. */
export const COVER = { x: 0.84, z: -8.55 * STEP, halfX: 0.3, halfZ: 0.225 };

export const groundY = (z: number): number =>
  z < ROAD_NEAR && z > ROAD_FAR ? -ROAD_DROP : 0;

/** Sideways offset (m) and rotation (rad) for each sheet in turn. */
export const SCATTER: ReadonlyArray<readonly [number, number]> = [
  [0.05, -0.14],
  [-0.09, 0.19],
  [0.07, -0.27],
  [-0.04, 0.1],
  [0.02, 0.31],
  [0.1, -0.12],
  [-0.08, 0.24],
  [0.04, -0.07],
  [0, 0],
  [0.06, -0.18],
];
