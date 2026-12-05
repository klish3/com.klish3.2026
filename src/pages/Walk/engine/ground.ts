import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Vector2,
  Vector4,
  type IUniform,
} from "three";
import { goboChunk } from "./shaders/gobo";
import { groundChunk } from "./shaders/ground";
import {
  HALF_WIDTH,
  KERB_RADIUS,
  MAX_SHADE_RECTS,
  ROAD_DROP,
  ROAD_FAR,
  ROAD_NEAR,
} from "./world";

export type Uniforms = Record<string, IUniform>;

interface ProfilePoint {
  z: number;
  y: number;
  nz: number;
  ny: number;
}

const point = (z: number, y: number, nz: number, ny: number): ProfilePoint => ({
  z,
  y,
  nz,
  ny,
});

/**
 * Cross-section of the street, walked from the viewer's end to the far end:
 * pavement, rounded kerb, sunken road, rounded kerb, pavement. Each entry is
 * one strip with its own normals, so flat faces stay crisp and the kerb
 * fillets stay smooth.
 */
const buildProfile = (
  zStart: number,
  zEnd: number,
): Array<[ProfilePoint, ProfilePoint]> => {
  const strips: Array<[ProfilePoint, ProfilePoint]> = [];
  const r = KERB_RADIUS;
  const arcSteps = 5;
  strips.push([point(zStart, 0, 0, 1), point(ROAD_NEAR + r, 0, 0, 1)]);
  for (let i = 0; i < arcSteps; i++) {
    const a0 = (i / arcSteps) * Math.PI * 0.5;
    const a1 = ((i + 1) / arcSteps) * Math.PI * 0.5;
    strips.push([
      point(
        ROAD_NEAR + r - r * Math.sin(a0),
        -r + r * Math.cos(a0),
        -Math.sin(a0),
        Math.cos(a0),
      ),
      point(
        ROAD_NEAR + r - r * Math.sin(a1),
        -r + r * Math.cos(a1),
        -Math.sin(a1),
        Math.cos(a1),
      ),
    ]);
  }
  strips.push([
    point(ROAD_NEAR, -r, -1, 0),
    point(ROAD_NEAR, -ROAD_DROP, -1, 0),
  ]);
  strips.push([
    point(ROAD_NEAR, -ROAD_DROP, 0, 1),
    point(ROAD_FAR, -ROAD_DROP, 0, 1),
  ]);
  strips.push([point(ROAD_FAR, -ROAD_DROP, 1, 0), point(ROAD_FAR, -r, 1, 0)]);
  for (let i = 0; i < arcSteps; i++) {
    const a0 = (1 - i / arcSteps) * Math.PI * 0.5;
    const a1 = (1 - (i + 1) / arcSteps) * Math.PI * 0.5;
    strips.push([
      point(
        ROAD_FAR - r + r * Math.sin(a0),
        -r + r * Math.cos(a0),
        Math.sin(a0),
        Math.cos(a0),
      ),
      point(
        ROAD_FAR - r + r * Math.sin(a1),
        -r + r * Math.cos(a1),
        Math.sin(a1),
        Math.cos(a1),
      ),
    ]);
  }
  strips.push([point(ROAD_FAR - r, 0, 0, 1), point(zEnd, 0, 0, 1)]);
  return strips;
};

const buildGeometry = (zStart: number, zEnd: number): BufferGeometry => {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const [a, b] of buildProfile(zStart, zEnd)) {
    const base = positions.length / 3;
    positions.push(
      -HALF_WIDTH,
      a.y,
      a.z,
      HALF_WIDTH,
      a.y,
      a.z,
      HALF_WIDTH,
      b.y,
      b.z,
      -HALF_WIDTH,
      b.y,
      b.z,
    );
    normals.push(0, a.ny, a.nz, 0, a.ny, a.nz, 0, b.ny, b.nz, 0, b.ny, b.nz);
    // The face normal of (0,1,3) is x-axis cross the strip direction; flip the
    // winding when that disagrees with the normal the profile asked for.
    const faceY = -(b.z - a.z);
    const faceZ = b.y - a.y;
    const agrees = faceY * (a.ny + b.ny) + faceZ * (a.nz + b.nz) >= 0;
    if (agrees)
      indices.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
    else indices.push(base, base + 3, base + 1, base + 1, base + 3, base + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
};

/** Give an ordinary material the same projected shadows as the ground. */
export const applyGobo = (
  material: MeshStandardMaterial,
  shared: Uniforms,
  lampCount: number,
): void => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\n${goboChunk(lampCount)}\nuniform vec3 uDimCol;\nuniform float uDimAll;\nvarying vec3 vWPos;`,
      )
      .replace(
        "#include <lights_fragment_end>",
        /* glsl */ `#include <lights_fragment_end>
        float pLit = gobo(vWPos);
        reflectedLight.directDiffuse *= pLit;
        reflectedLight.directSpecular *= pLit;
        `,
      )
      .replace(
        "#include <opaque_fragment>",
        "outgoingLight = mix(outgoingLight, uDimCol, uDimAll);\n#include <opaque_fragment>",
      );
  };
};

export interface Ground {
  mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  uniforms: {
    uRect: IUniform<Vector4[]>;
    uRectHalf: IUniform<Vector2[]>;
    uDim: IUniform<number>;
    uGloss: IUniform<number>;
  };
}

export const createGround = (
  shared: Uniforms,
  lampCount: number,
  zStart: number,
  zEnd: number,
): Ground => {
  const uniforms: Ground["uniforms"] = {
    uRect: {
      value: Array.from(
        { length: MAX_SHADE_RECTS },
        () => new Vector4(0, 0, 0, 0),
      ),
    },
    uRectHalf: {
      value: Array.from({ length: MAX_SHADE_RECTS }, () => new Vector2(0, 0)),
    },
    uDim: { value: 0 },
    uGloss: { value: 1 },
  };
  const material = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;",
      )
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNrm = normalize(mat3(modelMatrix) * objectNormal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\n${goboChunk(lampCount)}\n${groundChunk}\nfloat gRough;\nfloat gAo;\nvec3 gNormal;`,
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        float gHeight;
        vec3 gFlat = normalize(vWNrm);
        diffuseColor.rgb = pave(vWPos, gFlat, gRough, gHeight, gAo);
        gNormal = bumpNormal(vWPos, gFlat, gHeight, 1.0);
        `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = gRough;",
      )
      .replace(
        "#include <normal_fragment_maps>",
        "normal = normalize((viewMatrix * vec4(gNormal, 0.0)).xyz);",
      )
      .replace(
        "#include <lights_fragment_end>",
        /* glsl */ `#include <lights_fragment_end>
        float gLit = gobo(vWPos) * mix(1.0, gAo, 0.7);
        reflectedLight.directDiffuse *= gLit;
        reflectedLight.directSpecular *= gLit;
        reflectedLight.indirectDiffuse *= gAo;
        reflectedLight.indirectSpecular *= gAo;
        `,
      )
      .replace(
        "#include <opaque_fragment>",
        "outgoingLight = mix(outgoingLight, uDimCol, uDim);\n#include <opaque_fragment>",
      );
  };
  const mesh = new Mesh(buildGeometry(zStart, zEnd), material);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return { mesh, uniforms };
};
