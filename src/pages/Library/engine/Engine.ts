import {
  Box3,
  BufferGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  DepthTexture,
  DirectionalLight,
  Euler,
  Float32BufferAttribute,
  Fog,
  HalfFloatType,
  HemisphereLight,
  LinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  NoToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PMREMGenerator,
  Quaternion,
  Ray,
  Raycaster,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { fullscreenVertex } from "../../../lib/scene/fullscreen";
import { clamp, damp, hash1, lerp, smoothstep } from "../../../lib/scene/math";
import { postFragment } from "../../../lib/scene/post";
import type { Book } from "../books";
import {
  BookRig,
  createParts,
  createStrip,
  type Parts,
  type Uniforms,
} from "./Book";
import {
  LIBRARY_FONTS,
  blankCover,
  paintAtlas,
  paintBack,
  paintEdges,
  paintFront,
  paintLeaves,
  paintSpine,
} from "./drawPages";
import { FLOCK_CELLS, Flock } from "./flock";
import { wallFragment } from "./shaders/wall";
import {
  BUILDS,
  DAY,
  GAP,
  INTRO,
  NIGHT,
  PAGE,
  SHEET,
  SPREADS,
  TIMELINE,
  bookAt,
  isOutro,
  outroAt,
  outroStop,
  spreadAt,
  type BuildId,
  type Look,
} from "./world";

export interface EngineOptions {
  books: ReadonlyArray<Book>;
  dark: boolean;
  reduced: boolean;
  /** The book in front (-1 during the intro) and the spread it shows. */
  onActive: (index: number, spread: number) => void;
}

/** A rectangle in CSS pixels, measured from the top-left of the scene. */
export interface SlotRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A book and where it is in the room. */
interface Flight {
  rig: BookRig;
  /** Where it floats when it is not being read. */
  home: Vector3;
  turn: Euler;
  spin: Vector3;
  bob: number;
  /** -1 for a book that rests to the left of the flight path, 1 to the right. */
  side: number;
  front: CanvasTexture;
  back: CanvasTexture;
  spine: CanvasTexture;
  covered: boolean;
  atlas: CanvasTexture | null;
  /** How far it has come to the reading pose, 0 to 1. */
  read: number;
  hover: number;
  /** Progress of being picked up, 0 to 1. */
  open: number;
  position: Vector3;
  quaternion: Quaternion;
  scale: number;
  shown: boolean;
}

interface Palette {
  wallTop: Color;
  wallLow: Color;
  fog: Color;
  key: Color;
  sky: Color;
  floor: Color;
  dim: Color;
  look: Look;
}

const paletteOf = (look: Look): Palette => ({
  wallTop: new Color(look.wallTop),
  wallLow: new Color(look.wallLow),
  fog: new Color(look.fog),
  key: new Color(look.key),
  sky: new Color(look.sky),
  floor: new Color(look.floor),
  dim: new Color(look.dim),
  look,
});

/** The direction the window's light comes from: high, to the right, in front. */
const KEY_FROM = new Vector3(4.2, 5.2, 3.6).normalize();
const UP = new Vector3(0, 1, 0);
/** The book being read sits a little above the centre, clear of the caption. */
const READ_LIFT = 0.08;
const OPEN_SECONDS = 1;

const easeInOut = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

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
  private readonly books: ReadonlyArray<Book>;
  private readonly onActive: (index: number, spread: number) => void;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 0.1, 60);
  private readonly key = new DirectionalLight(0xffffff, 3);
  private readonly hemi = new HemisphereLight(0xffffff, 0x444444, 1);
  private readonly fog = new Fog(0x000000, 1, 2);
  private readonly reflections: WebGLRenderTarget;
  private readonly day = paletteOf(DAY);
  private readonly night = paletteOf(NIGHT);
  private readonly room: Uniforms;
  private readonly uTime = { value: 0 };
  private readonly wall: ShaderMaterial;
  private readonly parts = new Map<BuildId, Parts>();
  private readonly sheet = createStrip(SHEET.w, SHEET.h, SHEET.segments);
  private readonly blank: DataTexture;
  private readonly edges: CanvasTexture;
  private readonly flights: Flight[] = [];
  private readonly flock: Flock;
  private leaves: CanvasTexture | null = null;
  private readonly frameTarget: WebGLRenderTarget;
  private readonly triangle = fullscreenTriangle();
  private readonly postScene = new Scene();
  private readonly postCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly postMaterial: ShaderMaterial;
  private readonly raycaster = new Raycaster();
  private readonly resizeObserver: ResizeObserver;
  private readonly intersectionObserver: IntersectionObserver;

  // Scratch values, reused every frame.
  private readonly euler = new Euler();
  private readonly homeTurn = new Quaternion();
  private readonly readTurn = new Quaternion();
  private readonly readAt = new Vector3();
  private readonly heldAt = new Vector3();
  private readonly heldTurn = new Quaternion();
  private readonly tilt = new Quaternion();
  private readonly apart = new Vector3();
  private readonly ndc = new Vector2();
  private readonly ray = new Ray();
  private readonly inverse = new Matrix4();
  private readonly box = new Box3();
  private readonly hit = new Vector3();
  private heldScale = 1;
  private heldDistance = 3;

  private goal = INTRO;
  private p = INTRO;
  private primed = false;
  /** While true the flight waits where it was primed (the story's veil is up). */
  private holding = false;
  /** How far into the end of the chapter the flight is, 0 to 1. */
  private outro = 0;
  private speed = 0;
  private active = -2;
  private activeSpread = -1;
  private hoverIndex = -1;
  private openIndex: number | null = null;
  private heldSpread = 0;
  private slot: SlotRect | null = null;
  private dark: boolean;
  private darkAmount: number;
  private reduced: boolean;
  /** How far the room has stood down for a book being held, 0 to 1. */
  private dim = 0;
  private reading = 3.7;
  private focusDistance = 8;
  private pointerX = 0;
  private pointerY = 0;
  private parallaxX = 0;
  private parallaxY = 0;
  private time = 0;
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
    this.books = options.books;
    this.onActive = options.onActive;
    this.dark = options.dark;
    this.darkAmount = options.dark ? 1 : 0;
    this.reduced = options.reduced;
    this.phone = Math.min(window.innerWidth, window.innerHeight) < 600;

    const renderer = new WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.toneMapping = NoToneMapping;
    renderer.domElement.className = "block h-full w-full";
    host.appendChild(renderer.domElement);
    this.renderer = renderer;
    const sharpness = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // The light's own sideways and upward directions, for the window pattern.
    const lightRight = new Vector3().crossVectors(UP, KEY_FROM).normalize();
    const lightUp = new Vector3().crossVectors(KEY_FROM, lightRight);
    this.room = {
      uLightRight: { value: lightRight },
      uLightUp: { value: lightUp },
      uShade: { value: 0.2 },
      uKeyDir: { value: KEY_FROM.clone() },
      uKeyColor: { value: new Color() },
      uKey: { value: 1 },
      uSky: { value: new Color() },
      uFloor: { value: new Color() },
      uFill: { value: 0.2 },
      uFogColor: { value: new Color() },
      uFogNear: { value: 1 },
      uFogFar: { value: 2 },
      uDimColor: { value: new Color() },
      uTime: this.uTime,
    };

    this.key.position.copy(KEY_FROM).multiplyScalar(10);
    this.scene.add(this.key, this.key.target, this.hemi);
    this.scene.fog = this.fog;

    // Reflections for covers come from a small stock room, rendered once.
    const pmrem = new PMREMGenerator(renderer);
    const stockRoom = new RoomEnvironment();
    this.reflections = pmrem.fromScene(stockRoom, 0.04);
    this.scene.environment = this.reflections.texture;
    stockRoom.dispose();
    pmrem.dispose();

    this.wall = new ShaderMaterial({
      vertexShader: fullscreenVertex,
      fragmentShader: wallFragment,
      uniforms: {
        uWallTop: { value: new Color() },
        uWallLow: { value: new Color() },
        uGlow: { value: new Color() },
        uPool: { value: 0.1 },
        uPattern: { value: 0.2 },
        uDrift: { value: 0 },
        uShift: { value: new Vector2() },
        uAspect: { value: 1 },
      },
      depthTest: false,
      depthWrite: false,
    });
    const wallMesh = new Mesh(this.triangle, this.wall);
    wallMesh.frustumCulled = false;
    wallMesh.renderOrder = -1000;
    this.scene.add(wallMesh);

    this.blank = new DataTexture(
      new Uint8Array([255, 255, 255, 255]),
      1,
      1,
      RGBAFormat,
      UnsignedByteType,
    );
    this.blank.needsUpdate = true;
    this.edges = new CanvasTexture(paintEdges());
    this.edges.colorSpace = SRGBColorSpace;

    const coverWidth = this.phone ? 256 : 384;
    for (let i = 0; i < this.books.length; i++) {
      const book = this.books[i];
      const build = BUILDS[book.build];
      let parts = this.parts.get(book.build);
      if (!parts) {
        parts = createParts(build, this.edges);
        this.parts.set(book.build, parts);
      }
      const coverHeight = Math.round(
        (coverWidth * (PAGE.h + 2 * build.overhang)) /
          (PAGE.w + build.overhang),
      );
      const spineWidth = Math.max(
        8,
        Math.round(coverWidth * (build.block + 2 * build.board)),
      );
      const cover = (width: number): CanvasTexture => {
        const texture = new CanvasTexture(
          blankCover(width, coverHeight, book.cloth),
        );
        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = sharpness;
        return texture;
      };
      const front = cover(coverWidth);
      const back = cover(coverWidth);
      const spine = cover(spineWidth);
      const key = i * 17.3 + 3.1;
      const side = i % 2 === 0 ? -1 : 1;
      const rig = new BookRig(
        parts,
        this.sheet,
        { front, back, spine, cloth: book.cloth },
        this.room,
        this.blank,
        hash1(key + 9.9) * 40,
      );
      rig.group.visible = false;
      this.scene.add(rig.group);
      this.flights.push({
        rig,
        home: new Vector3(
          side * (2.5 + hash1(key) * 0.9),
          (hash1(key + 1.3) - 0.5) * 1.9,
          -GAP * i,
        ),
        turn: new Euler(
          (hash1(key + 2.1) - 0.5) * 1.3,
          -side * (0.35 + hash1(key + 3.4) * 0.9),
          (hash1(key + 4.6) - 0.5) * 1.1,
        ),
        spin: new Vector3(
          (hash1(key + 5.2) - 0.5) * 0.34,
          (hash1(key + 6.8) - 0.5) * 0.42,
          (hash1(key + 7.5) - 0.5) * 0.24,
        ),
        bob: hash1(key + 8.1) * 6.28,
        side,
        front,
        back,
        spine,
        covered: false,
        atlas: null,
        read: 0,
        hover: 0,
        open: 0,
        position: new Vector3(),
        quaternion: new Quaternion(),
        scale: build.scale,
        shown: false,
      });
    }

    this.flock = new Flock(this.phone ? 30 : 54, this.room, this.blank);
    this.scene.add(this.flock.mesh);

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
        uFocus: { value: 8 },
        uAperture: { value: 1 },
        uMaxBlur: { value: 8 },
        uTime: this.uTime,
        uVignette: { value: 0.4 },
        // This room is lit evenly, so the walk's warm and cool grade stays off.
        uWarm: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    const postMesh = new Mesh(this.triangle, this.postMaterial);
    postMesh.frustumCulled = false;
    this.postScene.add(postMesh);

    this.applyLook(0);
    this.resize();
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(host);
    this.intersectionObserver = new IntersectionObserver((entries) => {
      this.onScreen = entries.some((entry) => entry.isIntersecting);
      this.schedule();
    });
    this.intersectionObserver.observe(host);
    document.addEventListener("visibilitychange", this.schedule);

    this.loadFonts();
    this.schedule();
  }

  /** Where the flight should be, in books: -1 is the intro, 0 the first book. */
  setTarget(value: number): void {
    this.goal = clamp(value, INTRO, outroStop(this.books.length));
    if (!this.primed) {
      this.primed = true;
      // Start a little short and push in.
      this.p = this.goal - (this.reduced ? 0 : 0.5);
    }
  }

  /**
   * Hold the flight where it was primed while the page is covered, so the
   * push-in plays once it can be seen.
   */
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

  setDark(dark: boolean): void {
    this.dark = dark;
  }

  setReduced(reduced: boolean): void {
    this.reduced = reduced;
  }

  /** The area of the page a picked-up book should fill. */
  setSlot(slot: SlotRect | null): void {
    this.slot = slot;
  }

  /** Pick up a book, or put it back with null. */
  open(index: number | null): void {
    this.openIndex = index;
  }

  /** Which spread the picked-up book shows; may sit between two. */
  setHeldSpread(value: number): void {
    this.heldSpread = clamp(value, 0, SPREADS - 1);
  }

  /** Index of the book under a point of the viewport, or -1. */
  pick(clientX: number, clientY: number): number {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return -1;
    this.ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    );
    this.raycaster.setFromCamera(this.ndc, this.camera);
    let best = -1;
    let nearest = 22;
    for (let i = 0; i < this.flights.length; i++) {
      const flight = this.flights[i];
      if (!flight.shown) continue;
      const group = flight.rig.group;
      // Test the ray in the book's own frame, where its bounds are a plain box.
      this.inverse.copy(group.matrixWorld).invert();
      this.ray.copy(this.raycaster.ray).applyMatrix4(this.inverse);
      if (!this.ray.intersectBox(flight.rig.bounds(this.box), this.hit)) {
        continue;
      }
      const distance = this.hit
        .applyMatrix4(group.matrixWorld)
        .distanceTo(this.camera.position);
      if (distance < nearest) {
        nearest = distance;
        best = i;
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
    for (const flight of this.flights) {
      flight.rig.dispose();
      flight.front.dispose();
      flight.back.dispose();
      flight.spine.dispose();
      flight.atlas?.dispose();
    }
    for (const parts of this.parts.values()) parts.dispose();
    this.flock.dispose();
    this.leaves?.dispose();
    this.sheet.dispose();
    this.edges.dispose();
    this.blank.dispose();
    this.wall.dispose();
    this.reflections.dispose();
    this.triangle.dispose();
    this.postMaterial.dispose();
    this.frameTarget.depthTexture?.dispose();
    this.frameTarget.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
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
    const sample = "Aa0·";
    const timeout = window.setTimeout(done, 2500);
    Promise.all(LIBRARY_FONTS.map((font) => fonts.load(font, sample)))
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
    const portrait = camera.aspect < 0.8;
    camera.fov = portrait ? 50 : 36;
    camera.updateProjectionMatrix();
    // Far enough back that an open book takes a set share of the view.
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    this.reading = Math.max(
      2.2 / (2 * tan * camera.aspect * (portrait ? 0.94 : 0.56)),
      1.5 / (2 * tan * (portrait ? 0.46 : 0.6)),
    );
    this.fog.near = this.reading + 4;
    this.fog.far = this.reading + 34;
    this.room.uFogNear.value = this.fog.near;
    this.room.uFogFar.value = this.fog.far;
    this.wall.uniforms.uAspect.value = camera.aspect;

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
    const still = this.reduced;
    this.time += dt;
    this.uTime.value = this.time;

    const before = this.p;
    if (!this.holding) {
      this.p = still ? this.goal : damp(this.p, this.goal, 4, dt);
      if (Math.abs(this.goal - this.p) < 0.0004) this.p = this.goal;
    }
    this.speed = damp(this.speed, (this.p - before) / dt, 6, dt);

    const count = this.books.length;
    this.outro = smoothstep(0, 1, outroAt(this.p, count));
    // Past the last book the end of the chapter counts as one more place.
    const ending = isOutro(this.p, count);
    const index = ending ? count : bookAt(this.p, count);
    const spread =
      index < 0 || ending ? 0 : Math.round(spreadAt(this.p - index));
    if (index !== this.active || spread !== this.activeSpread) {
      this.active = index;
      this.activeSpread = spread;
      this.onActive(index, spread);
    }

    this.dim = still
      ? this.openIndex === null
        ? 0
        : 1
      : damp(this.dim, this.openIndex === null ? 0 : 1, 5, dt);

    this.applyLook(dt);
    this.placeCamera(dt);
    this.stream();
    this.poseBooks(dt);
    this.keepApart();
    for (const flight of this.flights) {
      if (!flight.shown) continue;
      const group = flight.rig.group;
      group.position.copy(flight.position);
      group.quaternion.copy(flight.quaternion);
      group.scale.setScalar(flight.scale);
    }
    this.flock.update(
      still ? 0 : this.time,
      this.camera.position.z,
      1 - this.dim,
      this.outro,
    );
    this.pullFocus(dt);

    this.renderer.setRenderTarget(this.frameTarget);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
  }

  /** Blend between the day and night settings. */
  private applyLook(dt: number): void {
    const want = this.dark ? 1 : 0;
    let k = dt === 0 ? want : damp(this.darkAmount, want, 3.6, dt);
    if (Math.abs(want - k) < 0.001) k = want;
    this.darkAmount = k;
    const a = this.day;
    const b = this.night;
    const mix = (pick: (look: Look) => number): number =>
      lerp(pick(a.look), pick(b.look), k);

    const power = mix((look) => look.keyPower);
    const fill = mix((look) => look.fill);
    // Scaled so the boards, lit by three.js, match the hand-lit paper.
    this.key.color.lerpColors(a.key, b.key, k);
    this.key.intensity = power * Math.PI;
    this.hemi.color.lerpColors(a.sky, b.sky, k);
    this.hemi.groundColor.lerpColors(a.floor, b.floor, k);
    this.hemi.intensity = fill * Math.PI;
    this.scene.environmentIntensity = mix((look) => look.room);
    this.fog.color.lerpColors(a.fog, b.fog, k);
    this.renderer.setClearColor(this.fog.color, 1);

    const room = this.room;
    (room.uKeyColor.value as Color).copy(this.key.color);
    room.uKey.value = power;
    (room.uSky.value as Color).copy(this.hemi.color);
    (room.uFloor.value as Color).copy(this.hemi.groundColor);
    room.uFill.value = fill;
    room.uShade.value = mix((look) => look.shade);
    (room.uFogColor.value as Color).copy(this.fog.color);
    (room.uDimColor.value as Color).lerpColors(a.dim, b.dim, k);

    const wall = this.wall.uniforms;
    (wall.uWallTop.value as Color).lerpColors(a.wallTop, b.wallTop, k);
    (wall.uWallLow.value as Color).lerpColors(a.wallLow, b.wallLow, k);
    (wall.uGlow.value as Color).copy(this.key.color);
    wall.uPool.value = mix((look) => look.glow);
    wall.uPattern.value = mix((look) => look.wallPattern);
    this.postMaterial.uniforms.uVignette.value = mix((look) => look.vignette);
  }

  /** The camera slides straight down -Z and never turns to look at anything. */
  private placeCamera(dt: number): void {
    const still = this.reduced;
    this.parallaxX = damp(this.parallaxX, still ? 0 : this.pointerX, 2.6, dt);
    this.parallaxY = damp(this.parallaxY, still ? 0 : this.pointerY, 2.6, dt);
    const camera = this.camera;
    camera.position.set(
      this.parallaxX * 0.22,
      -this.parallaxY * 0.15,
      -GAP * this.p + this.reading,
    );
    // At the end of the chapter it tips down after the falling leaves.
    const tip = this.outro * 0.72;
    // It leans against the way it has moved, so the subject stays near the middle.
    camera.rotation.set(
      this.parallaxY * 0.026 - tip,
      this.parallaxX * 0.042,
      still ? 0 : clamp(this.speed * 0.03, -0.05, 0.05),
      "YXZ",
    );
    camera.updateMatrixWorld();

    const wall = this.wall.uniforms;
    wall.uDrift.value = this.p * 0.12;
    (wall.uShift.value as Vector2).set(
      -this.parallaxX * 0.012,
      this.parallaxY * 0.01 - tip * 0.5,
    );
  }

  /** Work out where every book is and what its cover and leaves are doing. */
  private poseBooks(dt: number): void {
    const still = this.reduced;
    const time = still ? 0 : this.time;
    const cameraZ = -GAP * this.p + this.reading;
    const flutter = still ? 0 : Math.min(Math.abs(this.speed) * 0.4, 0.5) * 0.3;

    for (let i = 0; i < this.flights.length; i++) {
      const flight = this.flights[i];
      const rig = flight.rig;
      const t = this.p - i;
      const isOpen = this.openIndex === i;

      const pace = dt / (still ? 0.2 : OPEN_SECONDS);
      flight.open = clamp(flight.open + (isOpen ? pace : -pace), 0, 1);
      const held = easeInOut(flight.open);

      const shown = (t > TIMELINE.show && t < TIMELINE.hide) || flight.open > 0;
      flight.shown = shown;
      rig.group.visible = shown;
      if (!shown) {
        flight.read = 0;
        flight.hover = 0;
        continue;
      }

      // Adrift at home: a slow tumble and a gentle rise and fall.
      this.euler.set(
        flight.turn.x + flight.spin.x * time,
        flight.turn.y + flight.spin.y * time,
        flight.turn.z + flight.spin.z * time,
      );
      this.homeTurn.setFromEuler(this.euler);
      const position = flight.position.copy(flight.home);
      if (!still) position.y += Math.sin(time * 0.55 + flight.bob) * 0.11;

      // Brought in front of the camera to be read, then let go again.
      const read =
        smoothstep(TIMELINE.arrive[0], TIMELINE.arrive[1], t) *
        (1 - smoothstep(TIMELINE.leave[0], TIMELINE.leave[1], t));
      flight.read = read;
      this.readAt.set(0, READ_LIFT, cameraZ - this.reading);
      this.euler.set(
        -0.2,
        -flight.side * 0.08 + this.parallaxX * 0.1,
        flight.side * 0.02,
      );
      this.readTurn.setFromEuler(this.euler);
      position.lerp(this.readAt, read);
      flight.quaternion.slerpQuaternions(this.homeTurn, this.readTurn, read);
      let scale = rig.build.scale;

      const hovered = this.hoverIndex === i && this.openIndex === null;
      flight.hover = still
        ? hovered
          ? 1
          : 0
        : damp(flight.hover, hovered ? 1 : 0, 8, dt);
      if (flight.hover > 0.001) {
        this.apart.copy(this.camera.position).sub(position).normalize();
        position.addScaledVector(this.apart, 0.1 * flight.hover);
        scale *= 1 + 0.03 * flight.hover;
      }

      // While one book is held, the others sink back and fade.
      const away = this.dim * (1 - held);
      position.y -= 2.2 * away;
      scale *= 1 - 0.4 * away;
      rig.dim.value = away * 0.72;

      if (held > 0) {
        this.placeHeld(flight);
        position.lerp(this.heldAt, held);
        flight.quaternion.slerp(this.heldTurn, held);
        scale = lerp(scale, this.heldScale, held);
      }
      flight.scale = scale;

      const cover = Math.max(
        smoothstep(TIMELINE.open[0], TIMELINE.open[1], t) *
          (1 - smoothstep(TIMELINE.close[0], TIMELINE.close[1], t)),
        held,
      );
      rig.update(
        dt,
        cover,
        lerp(0.97, 0.985, held),
        isOpen ? this.heldSpread : spreadAt(t),
        flutter,
        still,
      );
    }
  }

  /** Push apart any two books that would pass through each other. */
  private keepApart(): void {
    const flights = this.flights;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < flights.length; i++) {
        const a = flights[i];
        if (!a.shown) continue;
        for (let j = i + 1; j < flights.length; j++) {
          const b = flights[j];
          if (!b.shown) continue;
          const reach = 1.15 * (a.scale + b.scale);
          const gap = this.apart.copy(b.position).sub(a.position);
          const distance = gap.length();
          if (distance >= reach) continue;
          if (distance < 0.0001) gap.set(b.side, 0, 0);
          else gap.multiplyScalar(1 / distance);
          // The book nearer to being read holds its place; the other gives way.
          const aHolds = Math.max(a.read, a.open) >= Math.max(b.read, b.open);
          const push = reach - distance;
          if (aHolds) b.position.addScaledVector(gap, push);
          else a.position.addScaledVector(gap, -push);
        }
      }
    }
  }

  /** Work out where a picked-up book must float to fill its slot on the page. */
  private placeHeld(flight: Flight): void {
    const camera = this.camera;
    const width = this.width;
    const height = this.height;
    const portrait = width / height < 0.8;
    const slot: SlotRect =
      this.slot ??
      (portrait
        ? {
            x: width * 0.06,
            y: height * 0.1,
            width: width * 0.88,
            height: height * 0.42,
          }
        : {
            x: width * 0.05,
            y: height * 0.14,
            width: width * 0.5,
            height: height * 0.72,
          });
    const build = flight.rig.build;
    const natural = build.scale;
    const wide = 2 * (PAGE.w + build.overhang) * natural;
    const tall = (PAGE.h + 2 * build.overhang) * natural;
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const fill = 0.92;
    // The distance at which the open book, at its own size, just fits.
    const needed = Math.max(
      tall / (2 * tan * ((slot.height * fill) / height)),
      wide / (2 * tan * camera.aspect * ((slot.width * fill) / width)),
    );
    // Kept within reach: beyond that the book changes size instead.
    const distance = clamp(needed, 1.7, this.reading * 0.95);
    this.heldScale = natural * clamp(distance / needed, 0.3, 1.5);
    this.heldDistance = distance;
    const nx = ((slot.x + slot.width / 2) / width) * 2 - 1;
    const ny = 1 - ((slot.y + slot.height / 2) / height) * 2;
    this.heldAt
      .set(nx * distance * tan * camera.aspect, ny * distance * tan, -distance)
      .applyMatrix4(camera.matrixWorld);
    this.euler.set(-0.12 + this.parallaxY * 0.05, this.parallaxX * 0.08, 0);
    this.tilt.setFromEuler(this.euler);
    this.heldTurn.copy(camera.quaternion).multiply(this.tilt);
  }

  /** Keep the lens focused on the book in hand, or the next one coming. */
  private pullFocus(dt: number): void {
    const cameraZ = this.camera.position.z;
    let reading = 0;
    let readDepth = this.reading;
    let ahead = Infinity;
    let heldDepth = 0;
    let held = 0;
    for (const flight of this.flights) {
      if (!flight.shown) continue;
      const depth = cameraZ - flight.position.z;
      if (flight.read > reading) {
        reading = flight.read;
        readDepth = depth;
      }
      if (depth > 1 && depth < ahead) ahead = depth;
      if (flight.open > held) {
        held = flight.open;
        heldDepth = this.heldDistance;
      }
    }
    if (ahead === Infinity) ahead = this.reading + GAP;
    let target = lerp(ahead, readDepth, reading);
    target = lerp(target, heldDepth, easeInOut(held));
    // The falling leaves are close by.
    target = lerp(target, 4.5, this.outro);
    this.focusDistance = this.reduced
      ? target
      : damp(this.focusDistance, target, 4, dt);
    const uniforms = this.postMaterial.uniforms;
    uniforms.uFocus.value = this.focusDistance;
    uniforms.uAperture.value = this.reduced ? 0.5 : lerp(1, 1.5, this.dim);
  }

  /** Paint artwork a little at a time: one job a frame, nearest book first. */
  private stream(): void {
    if (!this.fontsReady) return;
    const sharpness = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    let cover = -1;
    let wanted = -1;
    let coverGap = Infinity;
    let atlasGap = Infinity;
    for (let i = 0; i < this.flights.length; i++) {
      const flight = this.flights[i];
      const t = this.p - i;
      const isOpen = this.openIndex === i;
      const gap = isOpen ? -1 : Math.abs(t);
      if (!flight.covered && gap < coverGap) {
        coverGap = gap;
        cover = i;
      }
      if (flight.atlas === null) {
        if ((isOpen || (t > -1.6 && t < 1.1)) && gap < atlasGap) {
          atlasGap = gap;
          wanted = i;
        }
      } else if (Math.abs(t) > 2.6 && !isOpen && flight.open === 0) {
        flight.rig.setAtlas(null);
        flight.atlas.dispose();
        flight.atlas = null;
      }
    }

    if (cover >= 0) {
      const flight = this.flights[cover];
      const book = this.books[cover];
      paintFront(flight.front.image as HTMLCanvasElement, book);
      paintBack(flight.back.image as HTMLCanvasElement, book, book.excerpt);
      paintSpine(flight.spine.image as HTMLCanvasElement, book);
      flight.front.needsUpdate = true;
      flight.back.needsUpdate = true;
      flight.spine.needsUpdate = true;
      flight.covered = true;
      return;
    }

    if (this.leaves === null) {
      const texture = new CanvasTexture(
        paintLeaves(
          this.books,
          this.phone ? 160 : 224,
          FLOCK_CELLS.cols,
          FLOCK_CELLS.rows,
        ),
      );
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = sharpness;
      this.leaves = texture;
      this.flock.setSheet(texture);
      return;
    }

    if (wanted < 0) return;
    const texture = new CanvasTexture(
      paintAtlas(this.books[wanted], this.phone ? 320 : 448),
    );
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = sharpness;
    this.flights[wanted].atlas = texture;
    this.flights[wanted].rig.setAtlas(texture);
  }
}
