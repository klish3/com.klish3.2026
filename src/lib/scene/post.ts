/**
 * One pass over the rendered frame: depth of field from the depth buffer,
 * a soft highlight roll-off, a warm/cool grade, vignette and grain.
 * TAPS is supplied as a define.
 */
export const postFragment = /* glsl */ `
#include <packing>
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uRes;
uniform float uNear;
uniform float uFar;
uniform float uFocus;
uniform float uAperture;
uniform float uMaxBlur;
uniform float uTime;
uniform float uVignette;
uniform float uWarm;
varying vec2 vUv;

const float GOLDEN = 2.399963;

float distanceAt(vec2 uv) {
  return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar);
}

// blur radius in pixels for something this far from the lens
float blurFor(float dist) {
  return clamp(abs(dist - uFocus) / max(dist, 0.001) * uAperture, 0.0, 1.0) * uMaxBlur;
}

float grainAt(vec2 p) {
  return fract(sin(dot(p, vec2(41.31, 289.17))) * 9173.63);
}

vec3 rollOff(vec3 c) {
  const float knee = 0.78;
  vec3 over = max(c - knee, 0.0) / (1.0 - knee);
  return mix(c, knee + (1.0 - knee) * (1.0 - exp(-over)), step(knee, c));
}

void main() {
  float dist = distanceAt(vUv);
  float radius = blurFor(dist);
  vec3 sum = texture2D(tColor, vUv).rgb;
  float weight = 1.0;
  if (radius > 0.6) {
    for (int i = 0; i < TAPS; i++) {
      float fi = float(i) + 0.5;
      float r = sqrt(fi / float(TAPS)) * radius;
      vec2 uv = vUv + vec2(cos(fi * GOLDEN), sin(fi * GOLDEN)) * r / uRes;
      float d = distanceAt(uv);
      // a neighbour counts if its own blur reaches this pixel, or it lies behind
      float w = clamp(blurFor(d) - r + 1.0, 0.0, 1.0);
      w = max(w, step(dist, d) * 0.6);
      sum += texture2D(tColor, uv).rgb * w;
      weight += w;
    }
  }
  vec3 col = rollOff(sum / weight);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 cool = vec3(0.965, 0.99, 1.045);
  vec3 warm = vec3(1.035, 1.0, 0.955);
  col *= mix(vec3(1.0), mix(cool, warm, smoothstep(0.04, 0.6, luma)), uWarm * 0.9 + 0.1);
  vec2 c = vUv - 0.5;
  col *= 1.0 - dot(c, c) * uVignette;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (grainAt(vUv * uRes + fract(uTime) * 53.0) - 0.5) * 0.03;
}
`;
