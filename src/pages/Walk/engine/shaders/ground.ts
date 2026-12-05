import { COVER, FLAGS_END, KERB_WIDTH, MAX_SHADE_RECTS } from "../world";

const f = (value: number): string => value.toFixed(3);

/**
 * The whole street as one function of world position: colour, roughness,
 * a height in metres (turned into relief by bumpNormal) and occlusion.
 * Zones along the walk: stone flags, herringbone block paving, tactile
 * paving at the kerbs, a tarmac road, then cast concrete.
 */
export const groundChunk = /* glsl */ `
#define MAX_RECTS ${MAX_SHADE_RECTS}
uniform vec4 uRect[MAX_RECTS];
uniform vec2 uRectHalf[MAX_RECTS];
uniform float uDim;
uniform vec3 uDimCol;
uniform float uGloss;
varying vec3 vWPos;
varying vec3 vWNrm;

const float KERB_W = ${f(KERB_WIDTH)};
const vec2 COVER_C = vec2(${f(COVER.x)}, ${f(COVER.z)});
const vec2 COVER_HALF = vec2(${f(COVER.halfX)}, ${f(COVER.halfZ)});

float rnd(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// distance to the nearest of a set of parallel lines
float lineDist(float c, float period, float offset) {
  return abs(fract((c - offset) / period + 0.5) - 0.5) * period;
}

vec3 pave(vec3 p, vec3 n, out float rough, out float h, out float ao) {
  bool wall = n.y < 0.7;
  vec2 q = wall ? vec2(p.x, p.z + p.y * 2.3) : p.xz;
  float k = -p.z / uStep;
  vec4 n1 = texture2D(uNoise, q / 1.07);
  vec4 n2 = texture2D(uNoise, mat2(0.819, 0.574, -0.574, 0.819) * q / 0.37 + 0.29);
  vec4 n3 = texture2D(uNoise, q / 8.3 + 0.17);
  float dA = p.z - uRoadA;
  float dB = uRoadB - p.z;
  bool inRoad = !wall && dA < 0.0 && dB < 0.0;
  bool kerb = wall || (!inRoad && ((dA >= 0.0 && dA < KERB_W) || (dB >= 0.0 && dB < KERB_W)));
  float behind = dA >= 0.0 ? dA - KERB_W : dB - KERB_W;
  bool tactile = !kerb && !inRoad && behind >= 0.0 && behind < 0.4;
  bool slabs = false;
  vec2 slabCell = vec2(0.0);
  vec2 slabPos = vec2(0.0);
  vec3 c;
  rough = 0.9;
  h = 0.0;
  ao = 1.0;

  if (kerb) {
    // Granite kerb stones with a joint every 915 mm.
    c = vec3(0.34, 0.34, 0.345) * (0.85 + 0.3 * n2.r);
    float grain = smoothstep(0.25, 0.4, n2.b);
    float id = fract(n2.a * 7.3);
    c = mix(c, id < 0.4 ? vec3(0.08) : id < 0.8 ? vec3(0.45, 0.4, 0.38) : vec3(0.7), grain * 0.7);
    float joint = 1.0 - smoothstep(0.002, 0.005, lineDist(p.x, 0.915, 0.2));
    c *= 1.0 - 0.6 * joint;
    rough = 0.62;
    h = n2.r * 0.0004 - joint * 0.002;
  } else if (inRoad) {
    // Tarmac: dark binder, pale aggregate, pits and the odd oil patch.
    vec4 nr = texture2D(uNoise, mat2(0.819, 0.574, -0.574, 0.819) * q / 0.23 + 0.11);
    c = vec3(0.04, 0.039, 0.038) * (0.8 + 0.4 * n3.g);
    float stone = smoothstep(0.12, 0.5, nr.b);
    c = mix(c, vec3(0.078, 0.076, 0.072) * (0.6 + 0.8 * fract(nr.a * 9.1)), stone * 0.55);
    float pit = smoothstep(0.64, 0.72, n1.r) * (1.0 - stone);
    c *= 1.0 - 0.45 * pit;
    rough = 0.88;
    h = stone * 0.0007 - pit * 0.001;
    float oil = smoothstep(0.58, 0.72, n3.r) * smoothstep(0.42, 0.6, n3.g);
    c *= 1.0 - 0.3 * oil;
    rough -= 0.32 * oil;
    // Worn road paint: double yellow lines by each kerb, dashes down the middle.
    float edge = min(-dA, -dB);
    float aa = fwidth(edge) * 1.2 + 0.0005;
    float wear = smoothstep(0.28, 0.5, n1.r * 0.6 + n3.g * 0.5 + n2.r * 0.25 - 0.1) * (1.0 - pit);
    float yellow = clamp(strip(abs(edge - 0.27), 0.05, aa) + strip(abs(edge - 0.47), 0.05, aa), 0.0, 1.0) * wear;
    c = mix(c, vec3(0.62, 0.45, 0.05) * (0.85 + 0.25 * n2.r), yellow);
    float mid = 0.5 * (uRoadA + uRoadB);
    float dash = strip(abs(p.z - mid), 0.05, aa) * strip(abs(fract(p.x / 1.8 + 0.2) - 0.5) * 1.8, 0.5, fwidth(p.x) * 1.2 + 0.0005) * wear;
    c = mix(c, vec3(0.62, 0.61, 0.57), dash);
    float paint = max(yellow, dash);
    rough = mix(rough, 0.6, paint);
    h += paint * 0.0007;
    // Grime gathers in the gutter.
    ao = 1.0 - 0.5 * exp(-edge / 0.04);
    c *= 1.0 - 0.25 * exp(-edge / 0.12);
  } else if (tactile) {
    // Tactile paving: buff 400 mm slabs, six rows of domes on each.
    vec2 s = vec2(q.x, behind);
    vec2 sf = fract(s / 0.4) * 0.4;
    float joint = 1.0 - smoothstep(0.002, 0.005, min(min(sf.x, 0.4 - sf.x), min(sf.y, 0.4 - sf.y)));
    float r = length((fract(s / 0.066667) - 0.5) * 0.066667);
    float dome = 1.0 - smoothstep(0.004, 0.0125, r);
    c = vec3(0.5, 0.4, 0.22) * (0.82 + 0.3 * n3.g) * (0.9 + 0.2 * n2.r);
    c *= 1.0 - 0.35 * joint;
    c *= 1.0 - 0.14 * smoothstep(0.0125, 0.016, r) * (1.0 - smoothstep(0.016, 0.024, r));
    c *= 1.0 + 0.12 * dome;
    rough = 0.86 - 0.12 * dome;
    h = dome * 0.005 - joint * 0.003 + n2.r * 0.0003;
    ao = 1.0 - 0.3 * joint;
  } else if (k < ${f(FLAGS_END)}) {
    // Stone flags, 900 x 600 mm, laid in staggered rows.
    float row = floor(q.y / 0.6);
    float ux = q.x / 0.9 + 0.5 * mod(row, 2.0) + (rnd(vec2(row, 3.1)) - 0.5) * 0.3;
    slabs = true;
    slabCell = vec2(floor(ux), row);
    slabPos = vec2(fract(ux) * 0.9, fract(q.y / 0.6) * 0.6);
    float jd = min(min(slabPos.x, 0.9 - slabPos.x), min(slabPos.y, 0.6 - slabPos.y)) + (n2.r - 0.5) * 0.003;
    float joint = 1.0 - smoothstep(0.004, 0.008, jd);
    float tone = rnd(slabCell + 1.7);
    c = mix(vec3(0.46, 0.41, 0.33), vec3(0.36, 0.355, 0.34), tone);
    float bed = texture2D(uNoise, vec2(q.x * 0.21 + tone, q.y * 2.6 + q.x * 0.4)).r;
    c *= (0.82 + 0.3 * n3.g) * (0.9 + 0.2 * bed) * (0.92 + 0.16 * n2.r);
    c *= 1.0 - 0.25 * smoothstep(0.55, 0.75, n1.g) * smoothstep(0.3, 0.7, n3.r);
    c = mix(c, vec3(0.2, 0.19, 0.17), joint * 0.85);
    rough = mix(0.92, 1.0, joint);
    h = (tone - 0.5) * 0.0012 + bed * 0.0006 + n2.r * 0.0004 - joint * 0.004;
    ao = 1.0 - 0.45 * joint;
  } else if (dA >= 0.0) {
    // Clay block paving in a 45 degree herringbone.
    vec2 bp = mat2(0.7071, 0.7071, -0.7071, 0.7071) * q / 0.1;
    vec2 ci = floor(bp);
    vec2 fr = fract(bp);
    float m = mod(ci.x - ci.y, 4.0);
    vec2 id;
    vec2 uv;
    if (m < 0.5) { id = ci; uv = fr; }
    else if (m < 1.5) { id = ci - vec2(1.0, 0.0); uv = vec2(fr.x + 1.0, fr.y); }
    else if (m < 2.5) { id = ci - vec2(0.0, 1.0); uv = vec2(fr.y + 1.0, fr.x); }
    else { id = ci; uv = vec2(fr.y, fr.x); }
    float ed = min(min(uv.x, 2.0 - uv.x), min(uv.y, 1.0 - uv.y)) * 0.1;
    float joint = 1.0 - smoothstep(0.0015, 0.004, ed + (n2.r - 0.5) * 0.0015);
    float bevel = 1.0 - smoothstep(0.002, 0.009, ed);
    float t = rnd(id + 4.2);
    c = t < 0.5 ? vec3(0.3, 0.13, 0.085) : t < 0.8 ? vec3(0.36, 0.17, 0.1) : t < 0.93 ? vec3(0.22, 0.12, 0.09) : vec3(0.16, 0.15, 0.15);
    c *= (0.8 + 0.4 * n2.r) * (0.85 + 0.3 * n3.g);
    c = mix(c, vec3(0.17, 0.15, 0.12), joint * 0.9);
    rough = mix(0.84, 0.98, joint);
    h = (t - 0.5) * 0.0012 + n2.r * 0.0005 - bevel * 0.0022;
    ao = 1.0 - 0.4 * joint;
  } else {
    // Cast concrete with saw-cut joints.
    c = vec3(0.29, 0.29, 0.285) * (0.7 + 0.6 * n3.g) * (0.92 + 0.16 * n1.g) * (0.94 + 0.12 * n2.r);
    float pit = smoothstep(0.7, 0.76, n2.r);
    c *= 1.0 - 0.35 * pit;
    rough = 0.8 - 0.14 * n3.g;
    h = n2.r * 0.0003 - pit * 0.0006;
    float joint = 1.0 - smoothstep(0.0025, 0.0045, min(lineDist(p.z, 1.8, 0.9), lineDist(p.x, 2.4, 1.2)));
    c *= 1.0 - 0.6 * joint;
    h -= joint * 0.003;
    ao = 1.0 - 0.3 * joint;
    // A cast-iron cover with a raised tread.
    vec2 cv = abs(p.xz - COVER_C) - COVER_HALF;
    float cd = max(cv.x, cv.y);
    if (cd < 0.0) {
      float rim = smoothstep(-0.034, -0.026, cd);
      float gap = 1.0 - smoothstep(0.0, 0.005, -cd);
      vec2 tf = abs(fract(mat2(0.7071, 0.7071, -0.7071, 0.7071) * (p.xz - COVER_C) / 0.032) - 0.5);
      float lug = (1.0 - smoothstep(0.24, 0.32, max(tf.x, tf.y))) * (1.0 - rim);
      c = vec3(0.06, 0.056, 0.052) * (0.8 + 0.5 * n2.r);
      c = mix(c, vec3(0.17, 0.1, 0.06), smoothstep(0.5, 0.75, n1.g) * 0.5);
      c = mix(c, vec3(0.15, 0.148, 0.145), max(lug, rim) * 0.7);
      c *= 1.0 - 0.8 * gap;
      rough = mix(0.72, 0.38, max(lug, rim));
      h = lug * 0.002 + rim * 0.0012 - gap * 0.004;
      ao = 1.0 - 0.5 * gap;
    }
  }

  // A hairline crack runs across some of the stone flags.
  if (slabs && rnd(slabCell + 11.3) > 0.7) {
    vec2 rel = slabPos - vec2(0.45, 0.3) - (vec2(rnd(slabCell + 2.1), rnd(slabCell + 7.7)) - 0.5) * vec2(0.3, 0.2);
    float ang = rnd(slabCell + 5.3) * 3.14159;
    vec2 dir = vec2(cos(ang), sin(ang));
    float wobble = (texture2D(uNoise, q * 0.9 + 0.2).r - 0.5) * 0.05 + (n1.r - 0.5) * 0.006;
    float off = abs(dot(rel, vec2(-dir.y, dir.x)) + wobble);
    float crack = 1.0 - smoothstep(0.0006, 0.0016, off);
    c *= 1.0 - 0.6 * crack;
    h -= crack * 0.0012;
    ao *= 1.0 - 0.3 * crack;
  }

  // Old chewing gum, trodden flat.
  if (!wall && !tactile) {
    vec2 cell = floor(q / 0.37);
    if (rnd(cell + 3.7) > 0.91) {
      vec2 centre = (cell + 0.2 + 0.6 * vec2(rnd(cell + 1.3), rnd(cell + 9.1))) * 0.37;
      float radius = 0.006 + 0.008 * rnd(cell + 4.4);
      float gum = 1.0 - smoothstep(radius - 0.0012, radius + 0.0012, length(q - centre) + (n2.r - 0.5) * 0.002);
      c = mix(c, c * (inRoad ? 1.6 : 0.5), gum * 0.85);
      rough = mix(rough, 0.55, gum);
      h += gum * 0.0004;
    }
  }

  // Shade where each sheet of paper meets the ground.
  if (!wall) {
    for (int i = 0; i < MAX_RECTS; i++) {
      vec4 r = uRect[i];
      if (r.w <= 0.0) continue;
      vec2 d = p.xz - r.xy;
      float cs = cos(r.z);
      float sn = sin(r.z);
      vec2 e = abs(vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs)) - uRectHalf[i];
      float sd = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
      if (sd > 0.0) ao *= 1.0 - r.w * (0.45 * exp(-sd / 0.005) + 0.18 * exp(-sd / 0.05));
    }
  }

  c *= mix(1.0, 0.6, uNight);
  rough = clamp(rough * uGloss, 0.08, 1.0);
  return c;
}

// Tilt the normal by the slope of a height field, using screen-space derivatives.
vec3 bumpNormal(vec3 p, vec3 n, float h, float strength) {
  vec3 dpx = dFdx(p);
  vec3 dpy = dFdy(p);
  float limit = 2.5;
  float dhx = clamp(dFdx(h), -limit * length(dpx), limit * length(dpx));
  float dhy = clamp(dFdy(h), -limit * length(dpy), limit * length(dpy));
  vec3 r1 = cross(dpy, n);
  vec3 r2 = cross(n, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * n - strength * grad);
}
`;
