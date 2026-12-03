/**
 * The far wall of the room, painted on a triangle that covers the view:
 * a wash from floor to ceiling, and the light of a row of tall windows
 * thrown across it in slanted patches.
 */
export const wallFragment = /* glsl */ `
uniform vec3 uWallTop;
uniform vec3 uWallLow;
uniform vec3 uGlow;
uniform float uPool;
uniform float uPattern;
uniform float uDrift;
uniform vec2 uShift;
uniform float uAspect;
varying vec2 vUv;

// 1 inside a band of the given half width, fading over 'soft' at its edge
float band(float dist, float halfWidth, float soft) {
  return 1.0 - smoothstep(halfWidth - soft, halfWidth, dist);
}

void main() {
  vec2 uv = vUv + uShift;
  vec3 colour = mix(uWallLow, uWallTop, smoothstep(-0.15, 1.05, uv.y));

  // a broad pool of light, high and to the right
  vec2 fromPool = (uv - vec2(0.68, 0.64)) * vec2(uAspect, 1.0);
  float pool = exp(-dot(fromPool, fromPool) * 1.9);

  // each window's patch leans, and the row slides by as the flight moves on
  vec2 q = vec2((uv.x - 0.5) * uAspect, uv.y - 0.6);
  q.x += q.y * 0.34 + uDrift;
  float across = (fract(q.x / 1.5 + 0.5) - 0.5) * 1.5;
  float pane = band(abs(across), 0.3, 0.07) * band(abs(q.y), 0.3, 0.07);
  float bars = smoothstep(0.008, 0.03, abs(across))
    * smoothstep(0.008, 0.03, abs(abs(q.y) - 0.1));
  float fade = smoothstep(1.3, 0.2, length(fromPool));

  colour += uGlow * (pool * uPool + pane * bars * fade * uPattern);
  gl_FragColor = vec4(colour, 1.0);
}
`;
