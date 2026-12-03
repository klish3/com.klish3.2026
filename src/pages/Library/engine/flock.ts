import {
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Object3D,
  ShaderMaterial,
  Texture,
  type BufferGeometry,
  type IUniform,
} from "three";
import { hash1, smoothstep } from "../../../lib/scene/math";
import { createStrip, type Uniforms } from "./Book";
import { PAPER } from "./world";
import { flockFragment, flockVertex } from "./shaders/flock";

const LEAF = { w: 0.6, h: 0.84, segments: 8 } as const;
/** The leaves fill a tunnel this long, which repeats as the camera moves. */
const TUNNEL = 30;
/** How far behind the camera a leaf gets before it starts again far ahead. */
const BEHIND = 1;
const LANES: ReadonlyArray<number> = [3.3, 4.7, 6.2];
export const FLOCK_CELLS = { cols: 4, rows: 3 } as const;

interface Leaf {
  /** Where along the tunnel the leaf sits. */
  along: number;
  drift: number;
  lane: number;
  angle: number;
  swirl: number;
  size: number;
  spin: readonly [number, number, number];
  start: readonly [number, number, number];
}

/** Loose leaves that fill the room between the books. One draw call. */
export class Flock {
  readonly mesh: InstancedMesh<BufferGeometry, ShaderMaterial>;
  private readonly leaves: Leaf[] = [];
  private readonly placer = new Object3D();
  private readonly uSheet: IUniform<Texture>;
  private readonly uReady: IUniform<number> = { value: 0 };

  constructor(count: number, room: Uniforms, blank: Texture) {
    const geometry = createStrip(LEAF.w, LEAF.h, LEAF.segments);
    const seeds = new Float32Array(count);
    const cells = new Float32Array(count * 4);
    const total = FLOCK_CELLS.cols * FLOCK_CELLS.rows;
    for (let i = 0; i < count; i++) {
      const key = i * 13.37 + 5.1;
      seeds[i] = hash1(key);
      const cell = Math.floor(hash1(key + 1.9) * total) % total;
      cells[i * 4] = (cell % FLOCK_CELLS.cols) / FLOCK_CELLS.cols;
      cells[i * 4 + 1] =
        1 - (Math.floor(cell / FLOCK_CELLS.cols) + 1) / FLOCK_CELLS.rows;
      cells[i * 4 + 2] = 1 / FLOCK_CELLS.cols;
      cells[i * 4 + 3] = 1 / FLOCK_CELLS.rows;
      this.leaves.push({
        along: hash1(key + 2.7) * TUNNEL,
        drift: 0.25 + hash1(key + 3.3) * 0.5,
        lane: LANES[i % LANES.length] + (hash1(key + 4.1) - 0.5) * 0.9,
        angle: hash1(key + 5.9) * Math.PI * 2,
        swirl: (hash1(key + 6.5) - 0.5) * 0.08,
        size: 0.75 + hash1(key + 7.7) * 0.6,
        spin: [
          (hash1(key + 8.3) - 0.5) * 0.7,
          (hash1(key + 9.1) - 0.5) * 0.9,
          (hash1(key + 10.4) - 0.5) * 0.5,
        ],
        start: [
          hash1(key + 11.2) * 6.28,
          hash1(key + 12.8) * 6.28,
          hash1(key + 14.6) * 6.28,
        ],
      });
    }
    geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 1));
    geometry.setAttribute("aCell", new InstancedBufferAttribute(cells, 4));
    this.uSheet = { value: blank };
    const material = new ShaderMaterial({
      vertexShader: flockVertex,
      fragmentShader: flockFragment,
      uniforms: {
        ...room,
        uSheet: this.uSheet,
        uReady: this.uReady,
        uWidth: { value: LEAF.w },
        uPaper: { value: new Color(PAPER) },
      },
      side: DoubleSide,
    });
    this.mesh = new InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
  }

  setSheet(texture: Texture): void {
    this.uSheet.value = texture;
    this.uReady.value = 1;
  }

  /**
   * Place every leaf for this frame. 'time' moves them; 'amount' is 1 in
   * flight and falls to 0 while a book is being read.
   */
  update(time: number, cameraZ: number, amount: number): void {
    const mesh = this.mesh;
    mesh.visible = amount > 0.002;
    if (!mesh.visible) return;
    const placer = this.placer;
    for (let i = 0; i < this.leaves.length; i++) {
      const leaf = this.leaves[i];
      // Leaves stay where they are in the room, bar a slow drift toward
      // the viewer, so flying forward sends them streaming past.
      const raw = cameraZ + leaf.along - leaf.drift * time;
      const ahead = ((raw % TUNNEL) + TUNNEL) % TUNNEL;
      const around = leaf.angle + leaf.swirl * time;
      placer.position.set(
        Math.cos(around) * leaf.lane * 1.25,
        Math.sin(around) * leaf.lane * 0.62,
        cameraZ + BEHIND - ahead,
      );
      placer.rotation.set(
        leaf.start[0] + leaf.spin[0] * time,
        leaf.start[1] + leaf.spin[1] * time,
        leaf.start[2] + leaf.spin[2] * time,
      );
      // Grow in at the far end and shrink away at the near one.
      const grown =
        smoothstep(TUNNEL, TUNNEL * 0.84, ahead) *
        smoothstep(0, TUNNEL * 0.1, ahead);
      placer.scale.setScalar(Math.max(0.0001, leaf.size * grown * amount));
      placer.updateMatrix();
      mesh.setMatrixAt(i, placer.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
