import { paperChunk } from "./paper";

/** Loose leaves adrift in the room, all drawn in one call. */
export const flockVertex = /* glsl */ `
attribute float aSeed;
attribute vec4 aCell;
uniform float uTime;
uniform float uWidth;
varying vec2 vUv;
varying vec4 vCell;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vDepth;

// a leaf curls about its left edge, more or less as time passes
vec2 curl(float u) {
  float bend = (0.55 + 0.45 * sin(uTime * 0.6 + aSeed * 40.0)) * 1.1;
  float angle = bend * u * u;
  return vec2(cos(angle), sin(angle)) * u * uWidth;
}

void main() {
  vUv = uv;
  vCell = aCell;
  float u = uv.x;
  vec2 here = curl(u);
  vec2 along = normalize(curl(u + 0.02) - curl(u - 0.02));
  mat4 placed = modelMatrix * instanceMatrix;
  vec4 world = placed * vec4(here.x - uWidth * 0.5, position.y, here.y, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(placed) * vec3(-along.y, 0.0, along.x));
  vec4 seen = viewMatrix * world;
  vDepth = -seen.z;
  gl_Position = projectionMatrix * seen;
}
`;

export const flockFragment = /* glsl */ `
${paperChunk}
uniform sampler2D uSheet;
uniform float uReady;
uniform vec3 uPaper;
varying vec2 vUv;
varying vec4 vCell;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vDepth;

void main() {
  bool front = gl_FrontFacing;
  vec3 n = normalize(vNormal) * (front ? 1.0 : -1.0);
  vec2 at = front ? vUv : vec2(1.0 - vUv.x, vUv.y);
  vec3 ink = texture2D(uSheet, vCell.xy + at * vCell.zw).rgb;
  // the back is blank, with the print showing faintly through
  vec3 base = mix(uPaper, ink, (front ? 1.0 : 0.14) * uReady);
  vec3 colour = paperLight(base, n, vWorld, 0.34);
  gl_FragColor = vec4(inAir(colour, vDepth), 1.0);
}
`;
