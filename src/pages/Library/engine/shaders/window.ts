/**
 * Light through a tall window that is never modelled. A point is slid along
 * the light's direction onto a flat frame of glazing bars and leaf shade, so
 * the same patch of light crosses a cover, the page beside it and any book
 * that drifts through it.
 */
export const windowChunk = /* glsl */ `
uniform vec3 uLightRight;
uniform vec3 uLightUp;
uniform float uShade;

// distance to the nearest line of a set spaced 'period' apart
float toLine(float x, float period) {
  return abs(fract(x / period + 0.5) - 0.5) * period;
}

float windowLight(vec3 world) {
  vec2 q = vec2(dot(world, uLightRight), dot(world, uLightUp));
  q.x += q.y * 0.18;
  float panes = smoothstep(0.06, 0.24, toLine(q.x, 2.6)) * smoothstep(0.06, 0.24, toLine(q.y, 1.9));
  float mullion = smoothstep(0.28, 0.56, toLine(q.x + 1.3, 7.8));
  float leaves = sin(q.x * 1.7 + sin(q.y * 1.1 + 0.6) * 1.6) * sin(q.y * 1.4 - sin(q.x * 0.8) * 1.2);
  float dapple = mix(0.66, 1.0, smoothstep(-0.35, 0.3, leaves));
  return mix(uShade, 1.0, panes * mullion * dapple);
}
`;
