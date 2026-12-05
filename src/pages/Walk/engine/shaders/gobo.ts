import { CANOPY_HEIGHT, FLAGS_END, LAMP_POST, RAIL_X } from "../world";

const f = (value: number): string => value.toFixed(3);

/**
 * Light that reaches a point after passing street furniture which is never
 * modelled: railings, a tree canopy and a lamp post. Each is tested by
 * following the ray from the point toward the sun. Shared by the ground and
 * the paper so one shadow crosses both.
 */
export const goboChunk = (lampCount: number): string => /* glsl */ `
#define LAMPS ${lampCount}
uniform sampler2D uNoise;
uniform vec3 uSun;
uniform float uTime;
uniform float uNight;
uniform float uReveal;
uniform float uStep;
uniform float uRoadA;
uniform float uRoadB;
uniform float uRoadDrop;
uniform vec2 uLamps[LAMPS];

float levelAt(float z) {
  return (z < uRoadA && z > uRoadB) ? -uRoadDrop : 0.0;
}

// 1 inside a strip of the given half width, fading over 'soft' either side
float strip(float dist, float halfWidth, float soft) {
  return 1.0 - smoothstep(halfWidth - soft, halfWidth + soft, dist);
}

float gobo(vec3 p) {
  float height = max(p.y - levelAt(p.z), 0.0) + levelAt(p.z);
  vec2 toSun = normalize(uSun.xz);
  float climb = uSun.y / length(uSun.xz);
  float k = -p.z / uStep;
  float spread = mix(1.0, 2.4, uNight);
  float lit = 1.0;

  // Iron railings along the left of the pavement.
  float railZone = (1.0 - smoothstep(${f(FLAGS_END - 0.2)}, ${f(FLAGS_END + 0.3)}, k)) + smoothstep(7.4, 7.9, k);
  if (railZone > 0.001) {
    float run = (${f(RAIL_X)} - p.x) / toSun.x;
    if (run > 0.0) {
      float zHit = p.z + toSun.y * run;
      float yHit = height + run * climb;
      float soft = (0.0015 + 0.0085 * run) * spread;
      float vSoft = soft * climb + 0.003;
      float bars = strip(abs(fract(zHit / 0.11) - 0.5) * 0.11, 0.008, soft);
      bars = mix(bars, 0.145, smoothstep(0.02, 0.05, soft));
      float posts = strip(abs(fract(zHit / 2.2 + 0.3) - 0.5) * 2.2, 0.03, soft);
      float body = smoothstep(0.1 - vSoft, 0.1 + vSoft, yHit) * (1.0 - smoothstep(1.12 - vSoft, 1.12 + vSoft, yHit));
      float occ = max(bars, posts) * body;
      occ = max(occ, strip(abs(yHit - 0.98), 0.018, vSoft));
      occ = max(occ, strip(abs(yHit - 0.14), 0.018, vSoft));
      lit *= 1.0 - occ * railZone * 0.95;
    }
  }

  // A tree over the block paving: dappled light that moves with the wind.
  float treeZone = smoothstep(${f(FLAGS_END - 0.2)}, ${f(FLAGS_END + 0.4)}, k) * (1.0 - smoothstep(5.0, 5.5, k));
  if (treeZone > 0.001) {
    float run = (${f(CANOPY_HEIGHT)} - height) / uSun.y;
    vec2 c = (p.xz + uSun.xz * run) * 0.9;
    vec2 sway = vec2(sin(uTime * 0.6 + c.y * 1.4), cos(uTime * 0.47 + c.x * 1.2)) * 0.016;
    float n = texture2D(uNoise, c + sway).g * 0.52 + texture2D(uNoise, c * 3.1 + sway * 2.3 + 0.37).g * 0.48;
    lit *= 1.0 - smoothstep(0.45, 0.55, n) * treeZone * 0.9;
  }

  // A lamp post on the far pavement, casting across the road by day.
  {
    vec2 v = vec2(${f(LAMP_POST.x)}, ${f(LAMP_POST.z)}) - p.xz;
    float along = dot(v, toSun);
    if (along > 0.0) {
      float side = abs(v.x * toSun.y - v.y * toSun.x);
      float yHit = height + along * climb;
      float soft = (0.002 + 0.0085 * along) * spread;
      float occ = strip(side, 0.06, soft) * (1.0 - smoothstep(${f(LAMP_POST.height - 0.05)}, ${f(LAMP_POST.height + 0.05)}, yHit));
      lit *= 1.0 - occ * 0.93 * (1.0 - uNight);
    }
  }

  // The opening: sunlight arrives as a soft front crossing the scene.
  lit *= smoothstep(-1.3, 1.3, dot(p.xz, vec2(0.75, -0.66)) + uReveal);

  // At night, a pool of lamp light around each sheet.
  if (uNight > 0.001) {
    float pool = 0.0;
    for (int i = 0; i < LAMPS; i++) {
      vec2 d = p.xz - uLamps[i];
      pool += exp(-dot(d, d) * 2.8);
    }
    lit *= mix(1.0, min(pool, 1.0) * 1.1, uNight);
  }
  return lit;
}
`;
