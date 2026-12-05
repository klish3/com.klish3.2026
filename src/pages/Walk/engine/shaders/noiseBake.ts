/**
 * Rendered once into a repeating texture that every surface samples.
 *   R  fine grain
 *   G  slow, cloudy variation
 *   B  0 on cell borders rising to 1 inside each cell
 *   A  a random id per cell
 */
export const noiseBakeFragment = /* glsl */ `
precision highp float;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 x, float period) {
  vec2 i = floor(x);
  vec2 f = fract(x);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(mod(i, period));
  float b = hash21(mod(i + vec2(1.0, 0.0), period));
  float c = hash21(mod(i + vec2(0.0, 1.0), period));
  float d = hash21(mod(i + vec2(1.0, 1.0), period));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float layered(vec2 uv, float period, int octaves) {
  float sum = 0.0;
  float amp = 0.5;
  float norm = 0.0;
  for (int k = 0; k < 7; k++) {
    if (k >= octaves) break;
    sum += amp * valueNoise(uv * period, period);
    norm += amp;
    period *= 2.0;
    amp *= 0.5;
  }
  return sum / norm;
}

// x: distance to the nearest point, y: gap to the second nearest, z: cell id
vec3 cells(vec2 uv, float period) {
  vec2 x = uv * period;
  vec2 i = floor(x);
  vec2 f = fract(x);
  float d1 = 9.0;
  float d2 = 9.0;
  float id = 0.0;
  for (int gy = -1; gy <= 1; gy++) {
    for (int gx = -1; gx <= 1; gx++) {
      vec2 g = vec2(float(gx), float(gy));
      vec2 c = mod(i + g, period);
      vec2 o = vec2(hash21(c + 3.1), hash21(c + 11.7));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash21(c + 7.7);
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), id);
}

void main() {
  float fine = layered(vUv, 48.0, 5);
  float cloud = layered(vUv + 0.31, 3.0, 6);
  vec2 warp = (vec2(layered(vUv + 0.7, 12.0, 3), layered(vUv + 0.13, 12.0, 3)) - 0.5) * 0.012;
  vec3 c = cells(vUv + warp, 36.0);
  gl_FragColor = vec4(fine, cloud, clamp(c.y * 1.6, 0.0, 1.0), c.z);
}
`;
