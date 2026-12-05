import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector4,
  type IUniform,
  type Material,
} from "three";
import { clamp, smoothstep } from "../../../lib/scene/math";
import { pageFragment, pageVertex } from "./shaders/paper";
import { windowChunk } from "./shaders/window";
import {
  ATLAS,
  LEAVES,
  PAGE,
  PAPER,
  SHEET,
  SHEET_COUNT,
  STACK,
  type Build,
} from "./world";

export type Uniforms = Record<string, IUniform>;

/** A flat strip from x = 0 to its width, cut into segments so it can curl. */
export const createStrip = (
  width: number,
  height: number,
  segments: number,
): BufferGeometry => {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    positions.push(u * width, -height / 2, 0, u * width, height / 2, 0);
    uvs.push(u, 0, u, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
};

/** Replace a box's six face groups, so faces that share a material draw together. */
const regroup = (
  geometry: BoxGeometry,
  groups: ReadonlyArray<readonly [number, number, number]>,
): void => {
  geometry.clearGroups();
  for (const [start, count, material] of groups) {
    geometry.addGroup(start, count, material);
  }
};

/** The solid parts of one build of book, shared by every book of that build. */
export interface Parts {
  build: Build;
  board: BoxGeometry;
  half: BoxGeometry;
  spine: BoxGeometry;
  /** Page edges seen from the side, and the same turned for head and tail. */
  edge: Texture;
  edgeTurned: Texture;
  dispose: () => void;
}

export const createParts = (build: Build, edges: Texture): Parts => {
  const tall = PAGE.h + 2 * build.overhang;
  // Box faces come in the order +x, -x, +y, -y, +z, -z, six indices each.
  const board = new BoxGeometry(PAGE.w + build.overhang, tall, build.board);
  regroup(board, [
    [0, 24, 0],
    [24, 6, 1],
    [30, 6, 2],
  ]);
  const half = new BoxGeometry(PAGE.w, PAGE.h, build.block / 2);
  regroup(half, [
    [0, 6, 0],
    [6, 6, 1],
    [12, 12, 2],
    [24, 12, 1],
  ]);
  const spine = new BoxGeometry(
    build.board,
    tall,
    build.block + 2 * build.board,
  );
  regroup(spine, [
    [0, 6, 0],
    [6, 6, 1],
    [12, 24, 0],
  ]);
  // Thin books show fewer page edges.
  const density = clamp(build.block / 0.14, 0.2, 1);
  const edge = edges.clone();
  edge.wrapS = RepeatWrapping;
  edge.repeat.set(density, 1);
  const edgeTurned = edge.clone();
  edgeTurned.center.set(0.5, 0.5);
  edgeTurned.rotation = Math.PI / 2;
  // A copy of a texture is not sent to the graphics card until it is marked.
  edge.needsUpdate = true;
  edgeTurned.needsUpdate = true;
  return {
    build,
    board,
    half,
    spine,
    edge,
    edgeTurned,
    dispose: () => {
      board.dispose();
      half.dispose();
      spine.dispose();
      edge.dispose();
      edgeTurned.dispose();
    },
  };
};

/** Add the window's light, and the dimming of books not being read, to a standard material. */
const applyRoom = (
  material: MeshStandardMaterial,
  room: Uniforms,
  dim: IUniform<number>,
): void => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uLightRight: room.uLightRight,
      uLightUp: room.uLightUp,
      uShade: room.uShade,
      uDimColor: room.uDimColor,
      uDim: dim,
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoomAt;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvRoomAt = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\n${windowChunk}\nuniform vec3 uDimColor;\nuniform float uDim;\nvarying vec3 vRoomAt;`,
      )
      .replace(
        "#include <lights_fragment_end>",
        /* glsl */ `#include <lights_fragment_end>
        float roomLit = windowLight(vRoomAt);
        reflectedLight.directDiffuse *= roomLit;
        reflectedLight.directSpecular *= roomLit;
        `,
      )
      .replace(
        "#include <opaque_fragment>",
        "outgoingLight = mix(outgoingLight, uDimColor, uDim);\n#include <opaque_fragment>",
      );
  };
};

/** Where page number 'page' sits in the atlas, as an offset and a size. */
const cellOf = (page: number): Vector4 => {
  const inset = 0.0015;
  const column = page % ATLAS.cols;
  const row = Math.floor(page / ATLAS.cols);
  return new Vector4(
    column / ATLAS.cols + inset,
    1 - (row + 1) / ATLAS.rows + inset,
    1 / ATLAS.cols - 2 * inset,
    1 / ATLAS.rows - 2 * inset,
  );
};

export interface BookArt {
  front: Texture;
  back: Texture;
  spine: Texture;
  /** The colour of the cover material, for the boards' edges. */
  cloth: string;
}

interface SheetUniforms {
  uTurn: IUniform<number>;
  uLag: IUniform<number>;
  uFlutter: IUniform<number>;
}

const COVER_SPRING = { stiffness: 30, damping: 9 };
const LEAF_SPRING = { stiffness: 64, damping: 10 };
const BOUNCE = 0.12;
const SUBSTEP = 1 / 120;

/**
 * One book: two boards, a spine and a block of pages cut in two, joined by
 * hinges along the spine, with thin sheets between the halves that do all
 * the bending.
 *
 * Seen closed and face up, the spine runs along Y at x = 0, the pages reach
 * to +X and the front cover faces +Z.
 */
export class BookRig {
  /** Posed by the engine. */
  readonly group = new Group();
  readonly build: Build;
  /** How far this book is faded back while another is being read. */
  readonly dim: IUniform<number> = { value: 0 };
  /** The cover's angle, from 0 (shut) towards half a turn (flat open). */
  cover = 0;

  private readonly inner = new Group();
  private readonly coverPivot = new Group();
  private readonly spinePivot = new Group();
  private readonly sheetGroup = new Group();
  private readonly sheets: SheetUniforms[] = [];
  private readonly materials: Material[] = [];
  private readonly angle = new Float32Array(LEAVES);
  private readonly speed = new Float32Array(LEAVES);
  private readonly uCover: IUniform<number> = { value: 0 };
  private readonly uReady: IUniform<number> = { value: 0 };
  private readonly uAtlas: IUniform<Texture>;
  private readonly blank: Texture;
  private coverSpeed = 0;

  constructor(
    parts: Parts,
    sheet: BufferGeometry,
    art: BookArt,
    room: Uniforms,
    blank: Texture,
    seed: number,
  ) {
    const build = parts.build;
    this.build = build;
    this.blank = blank;
    this.uAtlas = { value: blank };

    const standard = (
      options: ConstructorParameters<typeof MeshStandardMaterial>[0],
    ): MeshStandardMaterial => {
      const material = new MeshStandardMaterial(options);
      applyRoom(material, room, this.dim);
      this.materials.push(material);
      return material;
    };
    const cloth = standard({
      color: new Color(art.cloth),
      roughness: build.rough,
    });
    const spineFace = standard({ map: art.spine, roughness: build.rough });
    const front = standard({ map: art.front, roughness: build.rough });
    const back = standard({ map: art.back, roughness: build.rough });
    const paper = standard({ color: new Color(PAPER), roughness: 0.92 });
    const edge = standard({ map: parts.edge, roughness: 0.95 });
    const edgeTurned = standard({ map: parts.edgeTurned, roughness: 0.95 });

    const boardX = (PAGE.w + build.overhang) / 2;
    const boardZ = build.block / 2 + build.board / 2;
    const halfZ = build.block / 4;

    const backBoard = new Mesh(parts.board, [cloth, paper, back]);
    backBoard.position.set(boardX, 0, -boardZ);
    const lowerHalf = new Mesh(parts.half, [edge, paper, edgeTurned]);
    lowerHalf.position.set(PAGE.w / 2, 0, -halfZ);

    const frontBoard = new Mesh(parts.board, [cloth, front, paper]);
    frontBoard.position.set(boardX, 0, boardZ);
    const upperHalf = new Mesh(parts.half, [edge, paper, edgeTurned]);
    upperHalf.position.set(PAGE.w / 2, 0, halfZ);
    this.coverPivot.add(frontBoard, upperHalf);

    const spine = new Mesh(parts.spine, [cloth, spineFace]);
    spine.position.set(-build.board / 2, 0, 0);
    this.spinePivot.add(spine);

    for (let i = 0; i < SHEET_COUNT; i++) {
      const uniforms = {
        ...room,
        uTurn: { value: 0 },
        uLag: { value: 0 },
        uFlutter: { value: 0 },
        uCover: this.uCover,
        uFlop: { value: build.flop },
        uSeed: { value: seed + i * 1.7 },
        uWidth: { value: SHEET.w },
        uRise: {
          value: new Vector2(
            STACK.base + (SHEET_COUNT - 1 - i) * STACK.gap,
            STACK.base + i * STACK.gap,
          ),
        },
        uAtlas: this.uAtlas,
        uReady: this.uReady,
        // The front of sheet i is page 2i - 1 and its back is page 2i.
        uFront: { value: cellOf(Math.max(0, 2 * i - 1)) },
        uBack: { value: cellOf(Math.min(2 * i, 2 * LEAVES)) },
        uPrinted: { value: new Vector2(i >= 1 ? 1 : 0, i <= LEAVES ? 1 : 0) },
        uPaper: { value: new Color(PAPER) },
        uDim: this.dim,
      };
      const material = new ShaderMaterial({
        vertexShader: pageVertex,
        fragmentShader: pageFragment,
        uniforms,
        side: DoubleSide,
      });
      this.materials.push(material);
      const mesh = new Mesh(sheet, material);
      // The shader moves every vertex, so the mesh's own bounds mean nothing.
      mesh.frustumCulled = false;
      this.sheetGroup.add(mesh);
      this.sheets.push(uniforms);
    }

    this.inner.add(
      backBoard,
      lowerHalf,
      this.coverPivot,
      this.spinePivot,
      this.sheetGroup,
    );
    this.group.add(this.inner);
    this.pose();
  }

  /** The painted pages, or null to show plain paper. */
  setAtlas(texture: Texture | null): void {
    this.uAtlas.value = texture ?? this.blank;
    this.uReady.value = texture ? 1 : 0;
  }

  /**
   * Move the cover and the leaves towards where they should be.
   * 'open' is how far the cover should be, 0 to 1; 'reach' is how flat a
   * fully open cover lies; 'spread' is how many leaves have been turned.
   */
  update(
    dt: number,
    open: number,
    reach: number,
    spread: number,
    flutter: number,
    still: boolean,
  ): void {
    const limit = Math.PI * reach;
    const coverGoal = clamp(open, 0, 1) * limit;
    const steps = still ? 1 : Math.max(1, Math.ceil(dt / SUBSTEP));
    const h = dt / steps;
    for (let step = 0; step < steps; step++) {
      if (still) {
        this.cover = coverGoal;
        this.coverSpeed = 0;
      } else {
        this.coverSpeed +=
          (COVER_SPRING.stiffness * (coverGoal - this.cover) -
            COVER_SPRING.damping * this.coverSpeed) *
          h;
        this.cover += this.coverSpeed * h;
        if (this.cover < 0) {
          this.cover = 0;
          this.coverSpeed *= -BOUNCE;
        } else if (this.cover > limit) {
          this.cover = limit;
          this.coverSpeed *= -BOUNCE;
        }
      }
      for (let leaf = 0; leaf < LEAVES; leaf++) {
        const goal = Math.min(
          this.cover,
          Math.PI * smoothstep(0, 1, spread - leaf),
        );
        if (still) {
          this.angle[leaf] = goal;
          this.speed[leaf] = 0;
          continue;
        }
        let speed =
          this.speed[leaf] +
          (LEAF_SPRING.stiffness * (goal - this.angle[leaf]) -
            LEAF_SPRING.damping * this.speed[leaf]) *
            h;
        let angle = this.angle[leaf] + speed * h;
        // No leaf passes the cover, the stack it rests on, or the leaf before it.
        const ceiling = leaf === 0 ? this.cover : this.angle[leaf - 1];
        if (angle < 0) {
          angle = 0;
          speed *= -BOUNCE;
        } else if (angle > ceiling) {
          angle = ceiling;
          speed = Math.min(speed, 0) - Math.max(speed, 0) * BOUNCE;
        }
        this.angle[leaf] = angle;
        this.speed[leaf] = speed;
      }
    }

    // Only a leaf in the air, or on top of a stack, is free to ripple.
    let turned = 0;
    for (let leaf = 0; leaf < LEAVES; leaf++) {
      if (this.angle[leaf] > Math.PI / 2) turned++;
    }
    for (let i = 0; i < SHEET_COUNT; i++) {
      const sheet = this.sheets[i];
      if (i === 0) {
        sheet.uTurn.value = this.cover;
      } else if (i <= LEAVES) {
        const leaf = i - 1;
        const loose = leaf === turned || leaf === turned - 1;
        sheet.uTurn.value = this.angle[leaf];
        sheet.uLag.value = still ? 0 : clamp(-0.08 * this.speed[leaf], -1, 1);
        sheet.uFlutter.value = loose ? flutter : 0;
      }
    }
    this.pose();
  }

  /** The space the book takes up, in the frame of its group. */
  bounds(target: Box3): Box3 {
    const build = this.build;
    const open = this.cover / Math.PI;
    const shift = this.inner.position.x;
    const tall = PAGE.h / 2 + build.overhang;
    const deep = build.block / 2 + build.board;
    target.min.set(
      shift - build.board - open * (PAGE.w + build.overhang),
      -tall,
      -deep,
    );
    target.max.set(shift + PAGE.w + build.overhang, tall, deep + open * 0.2);
    return target;
  }

  dispose(): void {
    for (const material of this.materials) material.dispose();
  }

  private pose(): void {
    const cover = this.cover;
    this.uCover.value = cover;
    this.coverPivot.rotation.y = -cover;
    // The spine swings at half the cover's rate, then tucks out of sight.
    this.spinePivot.rotation.y = -cover / 2;
    this.spinePivot.visible = cover < 1.25;
    this.sheetGroup.visible = cover > 0.02;
    // Shut, a book is centred on its cover; open, on its spine.
    const open = smoothstep(0, 1, cover / Math.PI);
    this.inner.position.x = (-PAGE.w / 2) * (1 - open);
  }
}
