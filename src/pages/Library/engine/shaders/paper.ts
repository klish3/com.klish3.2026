import { windowChunk } from "./window";

/**
 * Lighting for paper, written by hand so a thin sheet can let light through
 * and so pages match the boards beside them.
 */
export const paperChunk = /* glsl */ `
${windowChunk}
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform float uKey;
uniform vec3 uSky;
uniform vec3 uFloor;
uniform float uFill;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform vec3 uDimColor;

// 'through' is the share of light from behind that the sheet passes
vec3 paperLight(vec3 base, vec3 n, vec3 world, float through) {
  float facing = dot(n, uKeyDir);
  float pattern = windowLight(world);
  float direct = (max(facing, 0.0) + max(-facing, 0.0) * through) * pattern;
  vec3 ambient = mix(uFloor, uSky, n.y * 0.5 + 0.5) * uFill;
  vec3 eye = normalize(cameraPosition - world);
  float sheen = pow(max(dot(n, normalize(uKeyDir + eye)), 0.0), 30.0) * 0.045 * pattern;
  return base * (uKeyColor * uKey * direct + ambient) + uKeyColor * uKey * sheen;
}

vec3 inAir(vec3 colour, float depth) {
  return mix(colour, uFogColor, smoothstep(uFogNear, uFogFar, depth));
}
`;

/**
 * A page hinged on the spine. The mesh is a flat strip; each vertex is
 * swung about the spine by an angle that depends on how far along the page
 * it sits, which is what curls the sheet.
 */
export const pageVertex = /* glsl */ `
uniform float uTurn;
uniform float uLag;
uniform float uCover;
uniform float uFlop;
uniform float uFlutter;
uniform float uSeed;
uniform float uWidth;
uniform vec2 uRise;
uniform float uTime;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vDepth;

const float HALF_TURN = 3.14159265;

// where a point 'u' of the way from spine to fore-edge ends up, across and up
vec2 swing(float u) {
  // Pages at rest climb out of the gutter before they lie flat. That curve
  // is also the floor and the ceiling for a leaf on the move, so a lagging
  // or rippling leaf can never pass through the pages beneath it.
  float rest = uFlop * pow(max(1.0 - u, 0.0), 3.0) * smoothstep(0.0, 1.4, uCover);
  float angle = uTurn
    + uLag * u * u
    + uFlutter * sin(uTime * 6.0 + uSeed + 2.2 * u) * u;
  angle = clamp(angle, rest, max(rest, uCover - rest));
  return vec2(cos(angle), sin(angle)) * u * uWidth;
}

void main() {
  vUv = uv;
  float u = uv.x;
  vec2 here = swing(u);
  vec2 along = normalize(swing(u + 0.012) - swing(u - 0.012));
  // a sheet lands higher or lower depending on which stack it joins
  float landed = smoothstep(0.0, 1.0, uTurn / HALF_TURN);
  float lift = mix(uRise.x, uRise.y, landed);
  vec4 world = modelMatrix * vec4(here.x, position.y, here.y + lift, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * vec3(-along.y, 0.0, along.x));
  vec4 seen = viewMatrix * world;
  vDepth = -seen.z;
  gl_Position = projectionMatrix * seen;
}
`;

export const pageFragment = /* glsl */ `
${paperChunk}
uniform sampler2D uAtlas;
uniform float uReady;
uniform vec4 uFront;
uniform vec4 uBack;
uniform vec2 uPrinted;
uniform vec3 uPaper;
uniform float uDim;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vDepth;

void main() {
  bool recto = gl_FrontFacing;
  vec3 n = normalize(vNormal) * (recto ? 1.0 : -1.0);
  // the back of a leaf is a left-hand page, read from the spine outwards
  vec2 at = recto ? vUv : vec2(1.0 - vUv.x, vUv.y);
  vec4 cell = recto ? uFront : uBack;
  float printed = (recto ? uPrinted.x : uPrinted.y) * uReady;
  vec3 base = mix(uPaper, texture2D(uAtlas, cell.xy + at * cell.zw).rgb, printed);

  vec3 colour = paperLight(base, n, vWorld, 0.26);
  // pages darken as they dive into the gutter, and a little at the fore-edge
  colour *= 1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.24, vUv.x));
  colour *= 1.0 - 0.06 * smoothstep(0.95, 1.0, vUv.x);
  colour = mix(colour, uDimColor, uDim);
  gl_FragColor = vec4(inAir(colour, vDepth), 1.0);
}
`;
