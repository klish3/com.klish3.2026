import {
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DataTexture,
  DepthTexture,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  HemisphereLight,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NoToneMapping,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  Raycaster,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type Intersection,
} from "three";
import type { Sheet } from "../sheets";
import { SHEET_FONTS, paintSheet } from "./drawSheet";
import { applyGobo, createGround, type Ground, type Uniforms } from "./ground";
import { clamp, damp, hash1, lerp, smoothstep } from "../../../lib/scene/math";
import { PaperSheet, type PaperState } from "./Sheet";
import { fullscreenVertex } from "../../../lib/scene/fullscreen";
import { noiseBakeFragment } from "./shaders/noiseBake";
import { postFragment } from "../../../lib/scene/post";
import {
  OUTRO_SPAN,
  RISE,
  ROAD_DROP,
  ROAD_FAR,
  ROAD_NEAR,
  SCATTER,
  STEP,
  WALK_ON,
  groundY,
} from "./world";

export interface EngineOptions {
  sheets: ReadonlyArray<Sheet>;
  night: boolean;
  reduced: boolean;
  onActive: (index: number) => void;
}

/** A rectangle in CSS pixels, measured from the top-left of the scene. */
export interface SlotRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Stop {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** Height of the view, in metres, that frames this stop. */
  frame: number;
}

interface Look {
  sun: Color;
  power: number;
  elevation: number;
  sky: Color;
  bounce: Color;
  fill: number;
  gloss: number;
  vignette: number;
  warm: number;
  dim: Color;
  heldFill: number;
}

const DAY: Look = {
  sun: new Color("#ffd9ae"),
  power: 4,
  elevation: 24,
  sky: new Color("#a3b8d6"),
  bounce: new Color("#625c54"),
  fill: 0.95,
  gloss: 1,
  vignette: 0.4,
  warm: 1,
  dim: new Color("#15120f"),
  heldFill: 0.92,
};

const NIGHT: Look = {
  sun: new Color("#ffd8a8"),
  power: 4.4,
  elevation: 52,
  sky: new Color("#2f3d5c"),
  bounce: new Color("#14120f"),
  fill: 0.24,
  gloss: 0.74,
  vignette: 0.78,
  warm: 0.55,
  dim: new Color("#040507"),
  heldFill: 0.8,
};

/** Compass direction of the sun, as seen from above. */
const SUN_X = -0.833;
const SUN_Z = -0.553;
const SHADOW_BOX = 2.6;
const INTRO_SECONDS = 2.6;
const FALL_SECONDS = 1.7;
const UP = new Vector3(0, 1, 0);

const fullscreenTriangle = (): BufferGeometry => {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
  );
  return geometry;
};

/**
 * Owns the renderer and everything drawn with it. React tells it where the
 * page has scrolled to and what the pointer is doing; it does the rest on
 * its own animation frame.
 */
export class Engine {
  private readonly host: HTMLElement;
  private readonly sheets: ReadonlyArray<Sheet>;
  private readonly onActive: (index: number) => void;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 0.05, 40);
  private readonly sun = new DirectionalLight(0xffffff, 3);
  private readonly hemi = new HemisphereLight(0xffffff, 0x444444, 1);
  private readonly ground: Ground;
  private readonly papers: PaperSheet[] = [];
  private readonly leads: PaperSheet[] = [];
  private readonly stops: Stop[] = [];
  private readonly textures: Array<CanvasTexture | null>;
  private readonly heldMatrices: Matrix4[];
  private readonly heldDistance: Float32Array;
  private readonly openAmount: Float32Array;
  private readonly hoverAmount: Float32Array;
  private readonly noise: WebGLRenderTarget;
  private readonly blank: DataTexture;
  private readonly frameTarget: WebGLRenderTarget;
  private readonly triangle = fullscreenTriangle();
  private readonly postScene = new Scene();
  private readonly postCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly postMaterial: ShaderMaterial;
  private readonly prop = new Group();
  private readonly propParts: Array<{ dispose: () => void }> = [];
  private readonly raycaster = new Raycaster();
  private readonly resizeObserver: ResizeObserver;
  private readonly intersectionObserver: IntersectionObserver;

  private readonly sunDir = new Vector3();
  private readonly dimColor = new Color();
  private readonly uTime = { value: 0 };
  private readonly uNight = { value: 0 };
  private readonly uReveal = { value: 40 };
  private readonly uHeldFill = { value: 1 };
  private readonly uDimAll = { value: 0 };
  private readonly lamps: Vector2[];

  private readonly focus = new Vector3();
  private readonly aim = new Vector3();
  private readonly anchor = new Vector3();
  private readonly right = new Vector3();
  private readonly lift = new Vector3();
  private readonly ndc = new Vector2();
  private readonly hits: Intersection[] = [];
  private readonly state: PaperState = {
    time: 0,
    peel: 0,
    hover: 0,
    fall: 0,
    open: 0,
    held: null,
  };

  private goal = 0;
  private p = 0;
  private primed = false;
  private speed = 0;
  private active = -1;
  private hoverIndex = -1;
  private openIndex: number | null = null;
  private slot: SlotRect | null = null;
  private night: boolean;
  private nightAmount: number;
  private reduced: boolean;
  private dim = 0;
  private focusDistance = 1.4;
  private cameraDistance = 1.4;
  private pointerX = 0;
  private pointerY = 0;
  private parallaxX = 0;
  private parallaxY = 0;
  private time = 0;
  private introTime = 0;
  private waited = 0;
  private started = false;
  /** While true the opening waits (the story's veil is up). */
  private holding = false;
  /** How far into the end of the chapter the walk is, 0 to 1. */
  private outro = 0;
  /** How far the camera has risen at the end of the chapter, 0 to 1. */
  private rise = 0;
  private fontsReady = false;
  private phone = false;
  private width = 1;
  private height = 1;
  private raf = 0;
  private last = 0;
  private onScreen = true;
  private disposed = false;

  constructor(host: HTMLElement, options: EngineOptions) {
    this.host = host;
    this.sheets = options.sheets;
    this.onActive = options.onActive;
    this.night = options.night;
    this.nightAmount = options.night ? 1 : 0;
    this.reduced = options.reduced;
    this.phone = Math.min(window.innerWidth, window.innerHeight) < 600;
    const count = this.sheets.length;

    // Throws when WebGL is unavailable; the page then shows its plain list.
    const renderer = new WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer = renderer;
    renderer.toneMapping = NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.setClearColor(0x000000, 1);
    renderer.domElement.className = "block h-full w-full";
    host.appendChild(renderer.domElement);

    this.noise = this.bakeNoise();
    this.blank = new DataTexture(
      new Uint8Array([255, 255, 255, 255]),
      1,
      1,
      RGBAFormat,
    );
    this.blank.colorSpace = SRGBColorSpace;
    this.blank.needsUpdate = true;

    // Where each sheet lies, and how big a view it takes to frame it.
    for (let i = 0; i < count; i++) {
      const sheet = this.sheets[i];
      const [dx] = SCATTER[i % SCATTER.length];
      const z = -i * STEP;
      const spread = sheet.pile ? 0.44 : 0;
      this.stops.push({
        x: dx,
        y: groundY(z),
        z,
        w: sheet.w + spread,
        h: sheet.h + spread * 0.8,
        frame: 1,
      });
    }
    this.lamps = this.stops.map((stop) => new Vector2(stop.x, stop.z));
    this.textures = this.stops.map(() => null);
    this.heldMatrices = this.stops.map(() => new Matrix4());
    this.heldDistance = new Float32Array(count).fill(1);
    this.openAmount = new Float32Array(count);
    this.hoverAmount = new Float32Array(count);

    const shared: Uniforms = {
      uNoise: { value: this.noise.texture },
      uSun: { value: this.sunDir },
      uTime: this.uTime,
      uNight: this.uNight,
      uReveal: this.uReveal,
      uStep: { value: STEP },
      uRoadA: { value: ROAD_NEAR },
      uRoadB: { value: ROAD_FAR },
      uRoadDrop: { value: ROAD_DROP },
      uLamps: { value: this.lamps },
      uDimCol: { value: this.dimColor },
      uHeldFill: this.uHeldFill,
      uDimAll: this.uDimAll,
    };

    this.ground = createGround(shared, count, 5, -(count - 1) * STEP - 7);
    this.scene.add(this.ground.mesh);
    shared.uRect = this.ground.uniforms.uRect;
    shared.uRectHalf = this.ground.uniforms.uRectHalf;

    this.buildPapers(shared);
    this.buildProp(shared);

    const sun = this.sun;
    sun.castShadow = true;
    const mapSize = this.phone ? 1024 : 2048;
    sun.shadow.mapSize.set(mapSize, mapSize);
    sun.shadow.camera.left = -SHADOW_BOX;
    sun.shadow.camera.right = SHADOW_BOX;
    sun.shadow.camera.top = SHADOW_BOX;
    sun.shadow.camera.bottom = -SHADOW_BOX;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 24;
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.002;
    sun.shadow.radius = 2.5;
    this.scene.add(sun, sun.target, this.hemi);

    this.frameTarget = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      samples: this.phone ? 2 : 4,
      depthTexture: new DepthTexture(1, 1),
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      generateMipmaps: false,
    });
    this.postMaterial = new ShaderMaterial({
      vertexShader: fullscreenVertex,
      fragmentShader: postFragment,
      defines: { TAPS: this.phone ? 12 : 24 },
      uniforms: {
        tColor: { value: this.frameTarget.texture },
        tDepth: { value: this.frameTarget.depthTexture },
        uRes: { value: new Vector2(1, 1) },
        uNear: { value: this.camera.near },
        uFar: { value: this.camera.far },
        uFocus: { value: 1.4 },
        uAperture: { value: 0.75 },
        uMaxBlur: { value: 8 },
        uTime: this.uTime,
        uVignette: { value: 0.4 },
        uWarm: { value: 1 },
      },
      depthTest: false,
      depthWrite: false,
    });
    const postMesh = new Mesh(this.triangle, this.postMaterial);
    postMesh.frustumCulled = false;
    this.postScene.add(postMesh);

    this.resize();
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(host);
    this.intersectionObserver = new IntersectionObserver((entries) => {
      this.onScreen = entries.some((entry) => entry.isIntersecting);
      this.schedule();
    });
    this.intersectionObserver.observe(host);
    document.addEventListener("visibilitychange", this.schedule);

    if (this.reduced) this.introTime = INTRO_SECONDS + FALL_SECONDS + 2;
    this.loadFonts();
    this.schedule();
  }

  /**
   * Where the walk should be, as a sheet index that may sit between sheets.
   * One past the last sheet is the end of the chapter.
   */
  setTarget(value: number): void {
    this.goal = clamp(value, 0, this.sheets.length - 1 + OUTRO_SPAN);
    if (!this.primed) {
      this.primed = true;
      this.p = this.goal;
    }
  }

  /** Hold the opening while the page is covered, so it plays once it can be seen. */
  holdOpening(hold: boolean): void {
    this.holding = hold;
  }

  /** Pointer position across the scene, each axis from -1 to 1. */
  setPointer(x: number, y: number): void {
    this.pointerX = clamp(x, -1, 1);
    this.pointerY = clamp(y, -1, 1);
  }

  setHover(index: number): void {
    this.hoverIndex = index;
  }

  setNight(night: boolean): void {
    this.night = night;
  }

  setReduced(reduced: boolean): void {
    this.reduced = reduced;
    if (reduced) this.introTime = INTRO_SECONDS + FALL_SECONDS + 2;
  }

  /** The area of the page the picked-up sheet should cover. */
  setSlot(slot: SlotRect | null): void {
    this.slot = slot;
  }

  /** Pick up the sheet at a stop, or put it back with null. */
  open(index: number | null): void {
    this.openIndex = index;
  }

  /** Index of the sheet under a point of the viewport, or -1. */
  pick(clientX: number, clientY: number): number {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return -1;
    this.ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    );
    this.raycaster.setFromCamera(this.ndc, this.camera);
    let best = -1;
    let nearest = Infinity;
    for (const paper of this.papers) {
      if (!paper.mesh.visible || paper.contact < 0.4) continue;
      this.hits.length = 0;
      paper.mesh.raycast(this.raycaster, this.hits);
      for (const hit of this.hits) {
        if (hit.distance < nearest) {
          nearest = hit.distance;
          best = paper.spec.stop;
        }
      }
    }
    return best;
  }

  /** Advance the scene by hand, without waiting for animation frames. For checks in development. */
  step(frames: number, dt = 1 / 60): void {
    if (this.disposed) return;
    for (let i = 0; i < frames; i++) this.render(dt);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.resizeObserver.disconnect();
    this.intersectionObserver.disconnect();
    document.removeEventListener("visibilitychange", this.schedule);
    for (const paper of this.papers) paper.dispose();
    for (const texture of this.textures) texture?.dispose();
    for (const item of this.propParts) item.dispose();
    this.ground.mesh.geometry.dispose();
    this.ground.mesh.material.dispose();
    this.triangle.dispose();
    this.postMaterial.dispose();
    this.frameTarget.depthTexture?.dispose();
    this.frameTarget.dispose();
    this.noise.dispose();
    this.blank.dispose();
    this.sun.shadow.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private buildPapers(shared: Uniforms): void {
    const count = this.sheets.length;
    let slot = 0;
    for (let i = 0; i < count; i++) {
      const sheet = this.sheets[i];
      const stop = this.stops[i];
      const copies = sheet.pile ?? 1;
      const yaw = SCATTER[i % SCATTER.length][1] * 0.55;
      for (let j = 0; j < copies; j++) {
        const top = j === copies - 1;
        const key = i * 31.7 + j * 7.9;
        const scattered = copies > 1 && !top;
        const paper = new PaperSheet(
          {
            stop: i,
            slot,
            w: sheet.w,
            h: sheet.h,
            x: stop.x + (scattered ? (hash1(key + 1.1) - 0.5) * 0.44 : 0),
            z: stop.z + (scattered ? (hash1(key + 2.3) - 0.5) * 0.36 : 0),
            yaw: scattered
              ? (hash1(key + 3.7) - 0.5) * 2.6
              : copies > 1
                ? 0.12
                : yaw,
            layer: j,
            delay: (copies - 1 - j) * 0.024,
            side:
              copies > 1
                ? hash1(key + 5.3) > 0.5
                  ? 1
                  : -1
                : i % 2 === 0
                  ? 1
                  : -1,
            fold: sheet.fold === true,
            paper: sheet.paper,
            rough: sheet.rough,
          },
          shared,
          count,
          this.blank,
        );
        this.ground.uniforms.uRectHalf.value[slot].set(
          sheet.w / 2,
          sheet.h / 2,
        );
        this.papers.push(paper);
        this.scene.add(paper.mesh);
        if (top) this.leads[i] = paper;
        slot++;
      }
    }
  }

  /** One real object on the pavement, so something tall casts a true shadow. */
  private buildProp(shared: Uniforms): void {
    const count = this.sheets.length;
    const body = new MeshStandardMaterial({
      color: 0x0b0b0c,
      roughness: 0.42,
      metalness: 0.15,
    });
    const band = new MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.6 });
    applyGobo(body, shared, count);
    applyGobo(band, shared, count);
    const parts: Array<[BufferGeometry, MeshStandardMaterial, number]> = [
      [new CylinderGeometry(0.086, 0.096, 0.06, 24), body, 0.03],
      [new CylinderGeometry(0.056, 0.07, 0.86, 24), body, 0.49],
      [new CylinderGeometry(0.063, 0.065, 0.09, 24), band, 0.74],
      [
        new SphereGeometry(0.058, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        body,
        0.92,
      ],
    ];
    this.propParts.push(body, band);
    for (const [geometry, material, y] of parts) {
      this.propParts.push(geometry);
      const mesh = new Mesh(geometry, material);
      mesh.position.y = y;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.prop.add(mesh);
    }
    this.prop.position.set(-0.78, 0, -3.5 * STEP);
    this.scene.add(this.prop);
  }

  /** Render the shared noise texture once. Every surface is built from it. */
  private bakeNoise(): WebGLRenderTarget {
    const target = new WebGLRenderTarget(1024, 1024, {
      type: UnsignedByteType,
      format: RGBAFormat,
      wrapS: RepeatWrapping,
      wrapT: RepeatWrapping,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      generateMipmaps: true,
      depthBuffer: false,
    });
    target.texture.anisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    const material = new ShaderMaterial({
      vertexShader: fullscreenVertex,
      fragmentShader: noiseBakeFragment,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new Mesh(this.triangle, material);
    mesh.frustumCulled = false;
    const scene = new Scene();
    scene.add(mesh);
    this.renderer.setRenderTarget(target);
    this.renderer.render(scene, this.postCamera);
    this.renderer.setRenderTarget(null);
    material.dispose();
    return target;
  }

  private loadFonts(): void {
    const done = (): void => {
      this.fontsReady = true;
    };
    const fonts = document.fonts;
    if (!fonts) {
      done();
      return;
    }
    const sample = "Aa0×·";
    const timeout = window.setTimeout(done, 2500);
    Promise.all(SHEET_FONTS.map((font) => fonts.load(font, sample)))
      .catch(() => undefined)
      .then(() => {
        window.clearTimeout(timeout);
        done();
      });
  }

  private readonly schedule = (): void => {
    if (this.disposed) return;
    const shouldRun = this.onScreen && !document.hidden;
    if (shouldRun && this.raf === 0) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    } else if (!shouldRun && this.raf !== 0) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  };

  private readonly resize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.width = width;
    this.height = height;
    this.phone = Math.min(window.innerWidth, window.innerHeight) < 600;
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      this.phone ? 1.5 : 1.75,
    );
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    const pixelsWide = Math.round(width * ratio);
    const pixelsHigh = Math.round(height * ratio);
    this.frameTarget.setSize(pixelsWide, pixelsHigh);
    const camera = this.camera;
    camera.aspect = width / height;
    camera.fov = camera.aspect < 0.8 ? 46 : 36;
    camera.updateProjectionMatrix();
    for (const stop of this.stops) {
      stop.frame = Math.max(0.9, stop.h * 1.85, (stop.w * 1.6) / camera.aspect);
    }
    const uniforms = this.postMaterial.uniforms;
    (uniforms.uRes.value as Vector2).set(pixelsWide, pixelsHigh);
    uniforms.uMaxBlur.value = 8 * ratio;
    if (this.raf === 0 && this.last !== 0) this.render(0.016);
  };

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = clamp((now - this.last) / 1000, 0.001, 0.05);
    this.last = now;
    this.render(dt);
  };

  private render(dt: number): void {
    const count = this.sheets.length;
    const reduced = this.reduced;
    this.time += dt;
    this.uTime.value = this.time;

    // Hold the opening until there is artwork to show.
    if (!this.started) {
      this.waited += dt;
      const first = clamp(Math.round(this.p), 0, count - 1);
      if ((this.textures[first] !== null || this.waited > 3.5) && !this.holding)
        this.started = true;
    } else {
      this.introTime += dt;
    }

    // Ease toward the scroll position.
    const before = this.p;
    this.p = damp(this.p, this.goal, reduced ? 16 : 4.4, dt);
    if (Math.abs(this.goal - this.p) < 0.0004) this.p = this.goal;
    this.speed = damp(this.speed, (this.p - before) / dt, 8, dt);
    const p = this.p;
    this.outro = clamp((p - (count - 1)) / OUTRO_SPAN, 0, 1);
    this.rise = smoothstep(0.3, 1, this.outro);
    // Past the last sheet the end of the chapter counts as one more place.
    const active = clamp(Math.round(p), 0, count);
    if (active !== this.active) {
      this.active = active;
      this.onActive(active);
    }

    this.applyLook(dt);
    const introLeft = reduced
      ? 0
      : 1 - smoothstep(0, 1, this.introTime / INTRO_SECONDS);
    const distance = this.placeCamera(dt, introLeft);

    // The picked-up sheet, the dimming behind it and the pull of focus.
    const opening = this.openIndex;
    this.dim = damp(this.dim, opening === null ? 0 : 1, reduced ? 30 : 5, dt);
    if (this.dim < 0.001) this.dim = 0;
    let focusGoal = distance;
    for (let i = 0; i < count; i++) {
      const goal = opening === i ? 1 : 0;
      let amount = damp(this.openAmount[i], goal, reduced ? 30 : 6, dt);
      if (Math.abs(goal - amount) < 0.001) amount = goal;
      this.openAmount[i] = amount;
      if (amount > 0) this.placeHeld(i);
      const hoverGoal = this.hoverIndex === i && opening === null ? 1 : 0;
      let hover = damp(this.hoverAmount[i], hoverGoal, 6, dt);
      if (Math.abs(hoverGoal - hover) < 0.002) hover = hoverGoal;
      this.hoverAmount[i] = reduced ? 0 : hover;
    }
    if (opening !== null) focusGoal = this.heldDistance[opening];
    this.focusDistance = damp(this.focusDistance, focusGoal, 6, dt);
    const dimMix = this.dim * 0.58;
    this.ground.uniforms.uDim.value = dimMix;
    this.uDimAll.value = dimMix;

    // Sunlight sweeps in at the start.
    const revealDone = reduced || this.introTime > INTRO_SECONDS + 0.5;
    const sweep = revealDone
      ? 40
      : lerp(-4.2, 6.5, smoothstep(0, 1, this.introTime / INTRO_SECONDS));
    this.uReveal.value = sweep - (this.focus.x * 0.75 - this.focus.z * 0.66);

    // Every sheet: its shape this frame, and its mark on the ground.
    const state = this.state;
    state.time = this.time;
    const rects = this.ground.uniforms.uRect.value;
    for (const paper of this.papers) {
      const spec = paper.spec;
      const i = spec.stop;
      const lead = this.leads[i] === paper;
      if (!this.started) {
        paper.mesh.visible = false;
        rects[spec.slot].set(spec.x, spec.z, spec.yaw, 0);
        continue;
      }
      const away = Math.abs(i - Math.round(p));
      const fallDelay = 0.2 + away * 0.16 + spec.layer * 0.05;
      const fallen = clamp((this.introTime - fallDelay) / FALL_SECONDS, 0, 1);
      // Passed sheets lift away; at the end they settle again to be seen from above.
      state.peel = reduced
        ? 0
        : clamp((Math.min(p, count - 1) - i - 0.03 - spec.delay) / 0.72, 0, 1) *
          (1 - this.rise);
      state.hover = this.hoverAmount[i] * (lead ? 1 : 0.4);
      state.fall = reduced ? 0 : Math.pow(1 - fallen, 3);
      state.open = lead ? this.openAmount[i] : 0;
      state.held = lead ? this.heldMatrices[i] : null;
      paper.update(state);
      paper.uniforms.uDimS.value = dimMix * (1 - state.open);
      rects[spec.slot].set(spec.x, spec.z, spec.yaw, paper.contact);
    }

    this.prop.visible = Math.abs(p - 3.5) < 2.2;
    this.streamTextures();
    this.aimSun();

    const uniforms = this.postMaterial.uniforms;
    uniforms.uFocus.value = this.focusDistance;
    uniforms.uAperture.value = lerp(0.75, 2.2, this.dim);

    this.renderer.setRenderTarget(this.frameTarget);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
  }

  /** Blend between the day and night settings. */
  private applyLook(dt: number): void {
    let k = damp(this.nightAmount, this.night ? 1 : 0, 3.6, dt);
    if (Math.abs((this.night ? 1 : 0) - k) < 0.001) k = this.night ? 1 : 0;
    this.nightAmount = k;
    this.sun.color.lerpColors(DAY.sun, NIGHT.sun, k);
    this.sun.intensity = lerp(DAY.power, NIGHT.power, k);
    this.hemi.color.lerpColors(DAY.sky, NIGHT.sky, k);
    this.hemi.groundColor.lerpColors(DAY.bounce, NIGHT.bounce, k);
    this.hemi.intensity = lerp(DAY.fill, NIGHT.fill, k);
    const elevation = MathUtils.degToRad(
      lerp(DAY.elevation, NIGHT.elevation, k),
    );
    this.sunDir.set(
      SUN_X * Math.cos(elevation),
      Math.sin(elevation),
      SUN_Z * Math.cos(elevation),
    );
    this.dimColor.lerpColors(DAY.dim, NIGHT.dim, k);
    this.uNight.value = k;
    this.uHeldFill.value = lerp(DAY.heldFill, NIGHT.heldFill, k);
    this.ground.uniforms.uGloss.value = lerp(DAY.gloss, NIGHT.gloss, k);
    const uniforms = this.postMaterial.uniforms;
    uniforms.uVignette.value = lerp(DAY.vignette, NIGHT.vignette, k);
    uniforms.uWarm.value = lerp(DAY.warm, NIGHT.warm, k);
  }

  /** Put the camera over the walk. Returns its distance from the point it frames. */
  private placeCamera(dt: number, introLeft: number): number {
    const count = this.sheets.length;
    const p = clamp(this.p, 0, count - 1);
    const i0 = Math.min(count - 2, Math.floor(p));
    const f = p - i0;
    const from = this.stops[i0];
    const to = this.stops[i0 + 1];
    const ease = smoothstep(0, 1, f);
    const arc = Math.sin(Math.PI * f);
    const frame = lerp(from.frame, to.frame, ease);
    const camera = this.camera;
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    let distance = frame / (2 * tan) + 0.36 * arc + 1.8 * introLeft;
    let tilt = MathUtils.degToRad(12 + 8 * arc + 6 * introLeft);

    const focus = this.focus;
    focus.set(
      lerp(from.x, to.x, ease),
      lerp(from.y, to.y, smoothstep(0.3, 0.7, f)),
      -p * STEP,
    );

    // The end of the chapter: walk on past the last sheet, then rise over
    // the last few and look straight down.
    const rise = this.rise;
    if (this.outro > 0) {
      const lastZ = -(count - 1) * STEP;
      const walk = smoothstep(0, 0.45, this.outro);
      focus.z = lerp(lastZ - WALK_ON * STEP * walk, lastZ + STEP * 0.9, rise);
      focus.x = lerp(focus.x, 0, rise);
      // Low enough that the pavement still fills a wide screen.
      const height = Math.min(RISE, 5.4 / (tan * camera.aspect));
      distance = lerp(distance, height, rise);
      tilt = lerp(tilt, 0, rise);
    }

    const still = this.reduced;
    this.parallaxX = damp(this.parallaxX, still ? 0 : this.pointerX, 3, dt);
    this.parallaxY = damp(this.parallaxY, still ? 0 : this.pointerY, 3, dt);
    const t = this.time;
    const swayX = still
      ? 0
      : Math.sin(t * 0.71) * 0.004 + Math.sin(t * 1.33 + 1.1) * 0.002;
    const swayY = still ? 0 : Math.sin(t * 0.93 + 2.2) * 0.003;
    const swayZ = still
      ? 0
      : Math.cos(t * 0.58) * 0.004 + Math.sin(t * 1.17 + 0.4) * 0.0015;

    // The aim sits a little toward the viewer so the sheet rides above the caption.
    const offset = frame * (this.phone ? 0.07 : 0.035) * (1 - rise);
    this.aim.set(
      focus.x + this.parallaxX * 0.018,
      focus.y,
      focus.z + offset + this.parallaxY * 0.014,
    );
    camera.position.set(
      this.aim.x + this.parallaxX * 0.06 + swayX,
      focus.y + distance * Math.cos(tilt) + swayY,
      this.aim.z + distance * Math.sin(tilt) + this.parallaxY * 0.05 + swayZ,
    );
    camera.up.set(0, 0, -1);
    camera.lookAt(this.aim);
    if (!still) camera.rotateZ(clamp(this.speed * 0.02, -0.035, 0.035));
    camera.updateMatrixWorld();
    this.cameraDistance = distance;
    return distance;
  }

  /** Work out where a held sheet must float to cover its slot on the page. */
  private placeHeld(index: number): void {
    const camera = this.camera;
    const spec = this.leads[index].spec;
    const width = this.width;
    const height = this.height;
    const portrait = width / height < 0.8;
    const slot: SlotRect =
      this.slot ??
      (portrait
        ? {
            x: width * 0.08,
            y: height * 0.1,
            width: width * 0.84,
            height: height * 0.46,
          }
        : {
            x: width * 0.05,
            y: height * 0.12,
            width: width * 0.46,
            height: height * 0.76,
          });
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const fill = 0.94;
    const byHeight = spec.h / (2 * tan * ((slot.height * fill) / height));
    const byWidth =
      spec.w / (2 * tan * camera.aspect * ((slot.width * fill) / width));
    // Never further away than the ground: past that limit the sheet shrinks instead.
    const needed = Math.max(byHeight, byWidth);
    const distance = clamp(Math.min(needed, this.cameraDistance * 0.7), 0.2, 4);
    const scale = distance / needed;
    const nx = ((slot.x + slot.width / 2) / width) * 2 - 1;
    const ny = 1 - ((slot.y + slot.height / 2) / height) * 2;
    const held = this.heldMatrices[index];
    // Sheet axes in camera space: across = right, face = toward the lens, down the page = down.
    held.set(
      scale,
      0,
      0,
      nx * distance * tan * camera.aspect,
      0,
      0,
      -scale,
      ny * distance * tan,
      0,
      1,
      0,
      -distance,
      0,
      0,
      0,
      1,
    );
    held.premultiply(camera.matrixWorld);
    this.heldDistance[index] = distance;
  }

  /** Paint artwork for sheets near the camera, one per frame, and drop distant ones. */
  private streamTextures(): void {
    if (!this.fontsReady) return;
    const count = this.sheets.length;
    let wanted = -1;
    let nearest = Infinity;
    // Rising at the end, the view takes in the last few sheets.
    const at = Math.min(this.p, count - 1) - this.rise;
    for (let i = 0; i < count; i++) {
      const ahead = i - at;
      const loaded = this.textures[i];
      if (loaded === null) {
        if (ahead > -1.6 && ahead < 2.6 && Math.abs(ahead) < nearest) {
          nearest = Math.abs(ahead);
          wanted = i;
        }
      } else if (Math.abs(ahead) > 3.2 && this.openIndex !== i) {
        for (const paper of this.papers)
          if (paper.spec.stop === i) paper.setTexture(null);
        loaded.dispose();
        this.textures[i] = null;
      }
    }
    if (wanted < 0) return;
    const sheet = this.sheets[wanted];
    const base = this.phone ? 768 : 1024;
    const canvas = paintSheet(
      sheet,
      sheet.w < 0.2 ? Math.round(base * 0.6) : base,
      101 + wanted * 17,
    );
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.textures[wanted] = texture;
    for (const paper of this.papers)
      if (paper.spec.stop === wanted) paper.setTexture(texture);
  }

  /** Keep the shadow box over the view, moving it in whole texels so edges stay still. */
  private aimSun(): void {
    const sun = this.sun;
    const dir = this.sunDir;
    this.right.crossVectors(UP, dir).normalize();
    this.lift.crossVectors(dir, this.right);
    const texel = (SHADOW_BOX * 2) / sun.shadow.mapSize.x;
    const across = this.focus.dot(this.right);
    const along = this.focus.dot(this.lift);
    this.anchor
      .copy(this.focus)
      .addScaledVector(this.right, Math.round(across / texel) * texel - across)
      .addScaledVector(this.lift, Math.round(along / texel) * texel - along);
    sun.target.position.copy(this.anchor);
    sun.position.copy(this.anchor).addScaledVector(dir, 10);
  }
}
