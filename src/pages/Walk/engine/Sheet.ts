import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  Sphere,
  Vector3,
  type IUniform,
  type Matrix4,
  type Texture,
} from "three";
import type { Uniforms } from "./ground";
import { clamp, hash1, lerp, smoothstep } from "../../../lib/scene/math";
import { goboChunk } from "./shaders/gobo";
import { MAX_SHADE_RECTS, groundY } from "./world";

export interface PaperSpec {
  /** Which stop on the walk this sheet belongs to. */
  stop: number;
  /** Position in the contact-shade list; sheets later in the list lie on top. */
  slot: number;
  w: number;
  h: number;
  x: number;
  z: number;
  yaw: number;
  /** Stacking order inside a pile, 0 at the bottom. */
  layer: number;
  /** Extra scroll before the wind takes it, so a pile leaves one by one. */
  delay: number;
  /** -1 or 1: which way the wind carries it. */
  side: number;
  fold: boolean;
  paper: string;
  rough: number;
}

export interface PaperState {
  time: number;
  /** 0 lying still, 1 blown away. */
  peel: number;
  hover: number;
  /** 1 still in the air at the start, 0 landed. */
  fall: number;
  /** 0 on the ground, 1 held up to the camera. */
  open: number;
  held: Matrix4 | null;
}

const SEGMENTS = 40;
const scratch = new Vector3();

/**
 * One sheet of paper: a grid of vertices repositioned on the CPU. The sheet
 * is treated as a strip measured along the wind. Bending that strip gives the
 * peel, the hover lift and the tumble as it blows away.
 */
export class PaperSheet {
  readonly spec: PaperSpec;
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  readonly uniforms: {
    uBack: IUniform<Color>;
    uGoboMix: IUniform<number>;
    uHeld: IUniform<number>;
    uDimS: IUniform<number>;
    uSelf: IUniform<number>;
    uFlat: IUniform<number>;
  };
  /** How firmly the sheet sits on the ground, for the contact shade. */
  contact = 1;

  private readonly count: number;
  private readonly lu: Float32Array;
  private readonly lv: Float32Array;
  private readonly rest: Float32Array;
  private readonly arc: Float32Array;
  private readonly across: Float32Array;
  private readonly positions: Float32Array;
  private readonly attribute: BufferAttribute;
  private readonly profileA = new Float32Array(SEGMENTS + 1);
  private readonly profileY = new Float32Array(SEGMENTS + 1);
  private readonly windX: number;
  private readonly windZ: number;
  private readonly reach: number;
  private readonly seed: number;
  private readonly blank: Texture;
  private lastPeel = -1;
  private lastHover = -1;
  private lastOpen = -1;
  private lastFall = -1;

  constructor(
    spec: PaperSpec,
    shared: Uniforms,
    lampCount: number,
    blank: Texture,
  ) {
    this.spec = spec;
    this.blank = blank;
    this.seed = hash1(spec.slot * 3.7 + spec.stop * 11.1) * 40;

    const cols = spec.w > 0.3 ? 20 : spec.w > 0.2 ? 14 : 8;
    const rows = clamp(Math.round((cols * spec.h) / spec.w), 2, 30);
    const count = (cols + 1) * (rows + 1);
    this.count = count;
    this.lu = new Float32Array(count);
    this.lv = new Float32Array(count);
    this.rest = new Float32Array(count);
    this.arc = new Float32Array(count);
    this.across = new Float32Array(count);
    this.positions = new Float32Array(count * 3);

    // Wind in the sheet's own frame, nudged toward one corner so it peels on a diagonal.
    const worldX = spec.side * 0.9;
    const worldZ = -0.45;
    const cosYaw = Math.cos(spec.yaw);
    const sinYaw = Math.sin(spec.yaw);
    let dx = worldX * cosYaw - worldZ * sinYaw;
    let dz = worldX * sinYaw + worldZ * cosYaw;
    dx += (hash1(this.seed + 1.3) - 0.5) * 0.5;
    dz += (hash1(this.seed + 2.9) - 0.5) * 0.5;
    const len = Math.hypot(dx, dz);
    this.windX = dx / len;
    this.windZ = dz / len;
    this.reach =
      0.5 * (Math.abs(this.windX) * spec.w + Math.abs(this.windZ) * spec.h);

    const uvs = new Float32Array(count * 2);
    const corners = [0, 1, 2, 3].map(
      (c) => 0.002 + 0.007 * hash1(this.seed + c * 5.1),
    );
    const cornerRadius = 0.32 * Math.min(spec.w, spec.h);
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const i = r * (cols + 1) + c;
        const u = (c / cols - 0.5) * spec.w;
        const v = (r / rows - 0.5) * spec.h;
        this.lu[i] = u;
        this.lv[i] = v;
        uvs[i * 2] = c / cols;
        uvs[i * 2 + 1] = 1 - r / rows;
        this.arc[i] = this.reach - (u * this.windX + v * this.windZ);
        this.across[i] = -u * this.windZ + v * this.windX;

        // Resting shape: corners that never quite lie flat, a slow wave, old creases.
        let lift = 0;
        for (let k = 0; k < 4; k++) {
          const cu = (k % 2 === 0 ? -0.5 : 0.5) * spec.w;
          const cv = (k < 2 ? -0.5 : 0.5) * spec.h;
          const near =
            1 - clamp(Math.hypot(u - cu, v - cv) / cornerRadius, 0, 1);
          lift += corners[k] * near * near;
        }
        lift +=
          0.0009 *
          (1 +
            Math.sin(u * 13 + this.seed) * Math.cos(v * 9 + this.seed * 0.7));
        if (spec.fold) {
          lift +=
            0.005 * (1 - Math.abs(v) / (spec.h * 0.5)) +
            0.0035 * Math.exp(-Math.abs(v) / 0.018);
          lift += 0.0025 * Math.exp(-Math.abs(u) / 0.018);
        }
        this.rest[i] = lift;
      }
    }

    const indices: number[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * (cols + 1) + c;
        indices.push(i, i + cols + 1, i + 1, i + cols + 1, i + cols + 2, i + 1);
      }
    }

    const geometry = new BufferGeometry();
    this.attribute = new BufferAttribute(this.positions, 3);
    geometry.setAttribute("position", this.attribute);
    geometry.setAttribute(
      "normal",
      new BufferAttribute(new Float32Array(count * 3), 3),
    );
    geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.boundingSphere = new Sphere(new Vector3(spec.x, 0, spec.z), 1);

    const paper = new Color(spec.paper);
    this.uniforms = {
      uBack: { value: paper.clone().multiplyScalar(0.94) },
      uGoboMix: { value: 1 },
      uHeld: { value: 0 },
      uDimS: { value: 0 },
      uSelf: { value: spec.slot },
      uFlat: { value: 1 },
    };
    const material = new MeshStandardMaterial({
      color: paper,
      map: blank,
      roughness: spec.rough,
      metalness: 0,
      side: DoubleSide,
    });
    const own = this.uniforms;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared, own);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
        .replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          ${goboChunk(lampCount)}
          #define MAX_RECTS ${MAX_SHADE_RECTS}
          uniform vec4 uRect[MAX_RECTS];
          uniform vec2 uRectHalf[MAX_RECTS];
          uniform vec3 uBack;
          uniform vec3 uDimCol;
          uniform float uGoboMix;
          uniform float uHeld;
          uniform float uHeldFill;
          uniform float uDimS;
          uniform float uSelf;
          uniform float uFlat;
          varying vec3 vWPos;
          `,
        )
        .replace(
          "#include <map_fragment>",
          /* glsl */ `#include <map_fragment>
          // the reverse side shows bare paper with a ghost of the print
          if (!gl_FrontFacing) {
            float ghost = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            diffuseColor.rgb = uBack * (0.86 + 0.14 * ghost);
          }
          `,
        )
        .replace(
          "#include <lights_fragment_end>",
          /* glsl */ `#include <lights_fragment_end>
          float sLit = mix(1.0, gobo(vWPos), uGoboMix);
          // shade cast by sheets lying on top of this one
          float sUnder = 1.0;
          if (uFlat > 0.001) {
            for (int i = 0; i < MAX_RECTS; i++) {
              vec4 r = uRect[i];
              if (float(i) <= uSelf + 0.5 || r.w <= 0.0) continue;
              vec2 d = vWPos.xz - r.xy;
              float cs = cos(r.z);
              float sn = sin(r.z);
              vec2 e = abs(vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs)) - uRectHalf[i];
              float sd = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
              if (sd > 0.0) sUnder *= 1.0 - r.w * uFlat * (0.4 * exp(-sd / 0.004) + 0.16 * exp(-sd / 0.03));
            }
          }
          reflectedLight.directDiffuse *= sLit * mix(1.0, sUnder, 0.8);
          reflectedLight.directSpecular *= sLit * sUnder;
          reflectedLight.indirectDiffuse *= sUnder;
          #if NUM_DIR_LIGHTS > 0
            // a little sunlight passes through from the other side
            float sThrough = max(dot(-normal, directionalLights[0].direction), 0.0);
            reflectedLight.directDiffuse += directionalLights[0].color * sThrough * 0.2 * sLit * RECIPROCAL_PI * diffuseColor.rgb;
          #endif
          `,
        )
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
          outgoingLight = mix(outgoingLight, diffuseColor.rgb * uHeldFill, uHeld);
          outgoingLight = mix(outgoingLight, uDimCol, uDimS);
          #include <opaque_fragment>`,
        );
    };

    this.mesh = new Mesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.userData.stop = spec.stop;
  }

  setTexture(texture: Texture | null): void {
    const material = this.mesh.material;
    material.map = texture ?? this.blank;
    material.color.set(texture ? "#ffffff" : this.spec.paper);
  }

  update(state: PaperState): void {
    const { peel, hover, fall, open, time } = state;
    const spec = this.spec;
    const mesh = this.mesh;
    if (peel >= 1 && open <= 0) {
      mesh.visible = false;
      this.contact = 0;
      this.lastPeel = peel;
      return;
    }
    mesh.visible = true;

    const lift0 = smoothstep(0, 0.3, peel);
    const fly = smoothstep(0.2, 1, peel);
    const grounded =
      (1 - smoothstep(0, 0.25, peel)) *
      (1 - fall) *
      (1 - smoothstep(0, 0.4, open));
    this.contact = grounded;
    this.uniforms.uFlat.value = grounded;
    this.uniforms.uGoboMix.value = 1 - smoothstep(0.2, 0.8, open);
    this.uniforms.uHeld.value = smoothstep(0.3, 1, open) * 0.82;

    const animated = fly > 0 || fall > 0 || open > 0;
    if (
      !animated &&
      peel === this.lastPeel &&
      hover === this.lastHover &&
      open === this.lastOpen &&
      fall === this.lastFall
    ) {
      return;
    }
    this.lastPeel = peel;
    this.lastHover = hover;
    this.lastOpen = open;
    this.lastFall = fall;

    // Bend the strip: 'pitch' tips it up about its downwind end, 'curl' rolls the upwind end over.
    const curl = 1.3 * lift0 * (1 - 0.7 * fly) + 0.22 * hover + 0.5 * fall;
    const pitch = 2.1 * Math.pow(fly, 1.3) + 0.24 * lift0;
    const ripple = 0.35 * fly + 0.12 * fall;
    const span = this.reach * 2;
    const ds = span / SEGMENTS;
    let along = 0;
    let up = 0;
    this.profileA[0] = 0;
    this.profileY[0] = 0;
    for (let k = 0; k < SEGMENTS; k++) {
      const s = (k + 0.5) / SEGMENTS;
      const anchor = smoothstep(0, 0.25 + 0.5 * (1 - fly), s);
      const theta =
        pitch * anchor +
        curl * s * s +
        ripple * s * Math.sin(s * 9 - time * 7 + this.seed);
      along += Math.cos(theta) * ds;
      up += Math.sin(theta) * ds;
      this.profileA[k + 1] = along;
      this.profileY[k + 1] = up;
    }

    const rise = 1.3 * Math.pow(fly, 1.6) + 0.004 * hover;
    const drift = 2.4 * Math.pow(fly, 1.7) + 0.04 * lift0;
    const spinSign = hash1(this.seed + 6.1) > 0.5 ? 1 : -1;
    const spin = spinSign * 1.5 * Math.pow(fly, 1.5);
    const roll =
      fly * (0.5 * Math.sin(time * 1.7 + this.seed) + 0.35 * spinSign);
    const cosSpin = Math.cos(spin);
    const sinSpin = Math.sin(spin);
    const cosRoll = Math.cos(roll);
    const sinRoll = Math.sin(roll);
    const cosYaw = Math.cos(spec.yaw);
    const sinYaw = Math.sin(spec.yaw);
    const home = groundY(spec.z) + 0.0012 + spec.layer * 0.0009;
    const restScale = (1 - fly) * (1 - 0.7 * smoothstep(0, 1, open));

    // Falling at the start: dropping, rocking and sliding like a leaf.
    const drop = 1.15 * Math.pow(fall, 1.4);
    const rockA = 0.4 * fall * Math.sin(time * 4.6 + this.seed);
    const rockC = 0.34 * fall * Math.cos(time * 3.7 + this.seed * 1.3);
    const slideX = 0.3 * fall * Math.sin(time * 2.3 + this.seed) * spec.side;
    const slideZ = 0.22 * fall * Math.cos(time * 1.9 + this.seed);

    const held = open > 0 ? state.held : null;
    const pos = this.positions;
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < this.count; i++) {
      const t = (this.arc[i] / span) * SEGMENTS;
      const k = Math.min(SEGMENTS - 1, Math.floor(t));
      const f = t - k;
      let a = this.reach - lerp(this.profileA[k], this.profileA[k + 1], f);
      let c = this.across[i];
      let y =
        lerp(this.profileY[k], this.profileY[k + 1], f) +
        this.rest[i] * restScale;
      y += a * rockA + c * rockC;

      const rolledC = c * cosRoll - y * sinRoll;
      y = c * sinRoll + y * cosRoll;
      c = rolledC;
      const spunA = a * cosSpin - c * sinSpin;
      c = a * sinSpin + c * cosSpin;
      a = spunA + drift;

      const u = a * this.windX - c * this.windZ;
      const v = a * this.windZ + c * this.windX;
      let wx = spec.x + u * cosYaw + v * sinYaw + slideX;
      let wz = spec.z - u * sinYaw + v * cosYaw + slideZ;
      let wy = Math.max(
        home + y + rise + drop,
        groundY(wz) + 0.0012 + spec.layer * 0.0009,
      );

      if (held) {
        scratch
          .set(this.lu[i], this.rest[i] * 0.3, this.lv[i])
          .applyMatrix4(held);
        const e = smoothstep(
          0,
          1,
          clamp(open * 1.35 - 0.35 * (this.arc[i] / span), 0, 1),
        );
        wx = lerp(wx, scratch.x, e);
        wy = lerp(wy, scratch.y, e) + Math.sin(Math.PI * e) * 0.1;
        wz = lerp(wz, scratch.z, e);
      }

      pos[i * 3] = wx;
      pos[i * 3 + 1] = wy;
      pos[i * 3 + 2] = wz;
      if (wx < minX) minX = wx;
      if (wy < minY) minY = wy;
      if (wz < minZ) minZ = wz;
      if (wx > maxX) maxX = wx;
      if (wy > maxY) maxY = wy;
      if (wz > maxZ) maxZ = wz;
    }

    this.attribute.needsUpdate = true;
    const geometry = mesh.geometry;
    geometry.computeVertexNormals();
    const sphere = geometry.boundingSphere;
    if (sphere) {
      sphere.center.set(
        (minX + maxX) * 0.5,
        (minY + maxY) * 0.5,
        (minZ + maxZ) * 0.5,
      );
      sphere.radius = 0.5 * Math.hypot(maxX - minX, maxY - minY, maxZ - minZ);
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
