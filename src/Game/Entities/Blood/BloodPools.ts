import * as THREE from 'three';
import { BLOOD } from '../../../Config/blood';
import fragmentPars from '../../../Shaders/Patches/BloodPool/fragmentPars.glsl';
import map from '../../../Shaders/Patches/BloodPool/map.glsl';
import normal from '../../../Shaders/Patches/BloodPool/normal.glsl';
import roughness from '../../../Shaders/Patches/BloodPool/roughness.glsl';
import uv from '../../../Shaders/Patches/BloodPool/uv.glsl';
import vertexPars from '../../../Shaders/Patches/BloodPool/vertexPars.glsl';
import type {
  BloodPool,
  BloodPoolOptions,
  BloodPoolSpawner,
} from '../../../Types/blood';
import type HeightField from '../../World/Terrain/HeightField';

export default class BloodPools implements BloodPoolSpawner {
  private static readonly MAX_SLOPE = 0.45; // rise per run read as the steepest flow
  private static readonly SIZE_JITTER = 0.2; // ± share of the asked size
  private static readonly SEED_RANGE = 100;

  private readonly heightField: HeightField;
  private readonly snowLift: () => number;
  private readonly root: THREE.Group;
  private readonly shared: {
    readonly uTime: THREE.IUniform<number>;
    readonly uPad: THREE.IUniform<number>;
    readonly uFlowShape: THREE.IUniform<THREE.Vector3>;
  };

  public readonly pools: BloodPool[];

  public constructor(
    root: THREE.Group,
    heightField: HeightField,
    snowLift: () => number,
  ) {
    this.root = root;
    this.heightField = heightField;
    this.snowLift = snowLift;
    this.pools = [];
    this.shared = {
      uTime: { value: 0 },
      uPad: { value: BLOOD.poolPad },
      uFlowShape: {
        value: new THREE.Vector3(
          BLOOD.flow.stretch,
          BLOOD.flow.fingers,
          BLOOD.flow.wobble,
        ),
      },
    };
    for (let i = 0; i < BLOOD.maxPools; i++) this.pools.push(this.createPool());
  }

  public get flowShape(): THREE.Vector3 {
    return this.shared.uFlowShape.value;
  }

  public get liveCount(): number {
    return this.pools.filter((pool) => pool.mesh.visible).length;
  }

  public spawn(options: BloodPoolOptions): BloodPool {
    const pool = this.freePool();
    const ground = BLOOD.ground;
    pool.size =
      options.size *
      (1 - BloodPools.SIZE_JITTER / 2 + Math.random() * BloodPools.SIZE_JITTER);
    pool.growTime = options.growTime ?? ground.growTime;
    pool.linger = options.linger ?? ground.linger;
    pool.fade = options.fade ?? ground.fade;
    pool.holdWhile = options.holdWhile ?? null;
    pool.age = 0;
    pool.released = 0;
    const { uniforms } = pool;
    uniforms.uGrow.value = 0;
    uniforms.uDry.value = 0;
    uniforms.uAlpha.value = 1;
    uniforms.uSeed.value = Math.random() * BloodPools.SEED_RANGE;
    uniforms.uFlowProgress.value = 0;
    this.drape(pool, options.x, options.z);
    pool.mesh.visible = true;
    return pool;
  }

  public release(pool: BloodPool): void {
    pool.holdWhile = null;
  }

  public clear(): void {
    for (const pool of this.pools) {
      pool.mesh.visible = false;
      pool.holdWhile = null;
    }
  }

  public update(delta: number, elapsed: number): void {
    this.shared.uTime.value = elapsed;
    for (const pool of this.pools) {
      if (pool.mesh.visible) this.step(pool, delta);
    }
  }

  public destroy(): void {
    for (const pool of this.pools) {
      pool.geometry.dispose();
      pool.material.dispose();
      pool.mesh.removeFromParent();
    }
    this.pools.length = 0;
  }

  private step(pool: BloodPool, delta: number): void {
    const { uniforms } = pool;
    pool.age += delta;
    const grown = Math.min(1, pool.age / pool.growTime);
    uniforms.uGrow.value = 1 - (1 - grown) ** 3;
    uniforms.uDry.value = Math.min(1, pool.age / BLOOD.ground.dryTime);
    uniforms.uFlowProgress.value =
      1 - Math.exp(-pool.age / BLOOD.flow.flowTime);
    if (pool.holdWhile && !pool.holdWhile()) pool.holdWhile = null;
    if (pool.holdWhile) return;
    pool.released += delta;
    const fading = (pool.released - pool.linger) / pool.fade;
    if (fading >= 1) pool.mesh.visible = false;
    else if (fading > 0) uniforms.uAlpha.value = 1 - fading;
  }

  private freePool(): BloodPool {
    const idle = this.pools.find((pool) => !pool.mesh.visible);
    if (idle) return idle;
    return this.pools.reduce((oldest, pool) =>
      pool.age > oldest.age ? pool : oldest,
    );
  }

  private drape(pool: BloodPool, x: number, z: number): void {
    const position = pool.geometry.getAttribute('position');
    const angle = Math.random() * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const span = pool.size * BLOOD.poolPad;
    const lift = BLOOD.poolLift + this.snowLift();
    const reach = Math.max(0.4, pool.size * 0.4);
    const height = this.heightField;
    const gradientX =
      (height.getHeight(x + reach, z) - height.getHeight(x - reach, z)) /
      (2 * reach);
    const gradientZ =
      (height.getHeight(x, z + reach) - height.getHeight(x, z - reach)) /
      (2 * reach);
    const slope = Math.hypot(gradientX, gradientZ);
    const flow = pool.uniforms.uFlow.value;
    if (slope > 1e-4) {
      const downX = -gradientX / slope;
      const downZ = -gradientZ / slope;
      flow.set(
        downX * cos + downZ * sin,
        downX * sin - downZ * cos,
        Math.min(1, slope / BloodPools.MAX_SLOPE),
      );
    } else flow.set(0, 1, 0);
    const segments = BLOOD.poolSegments;
    for (let i = 0; i < position.count; i++) {
      const localX = ((i % (segments + 1)) / segments - 0.5) * span;
      const localZ = (Math.floor(i / (segments + 1)) / segments - 0.5) * span;
      const worldX = x + localX * cos - localZ * sin;
      const worldZ = z + localX * sin + localZ * cos;
      position.setXYZ(
        i,
        worldX,
        height.getHeight(worldX, worldZ) + lift,
        worldZ,
      );
    }
    position.needsUpdate = true;
    pool.geometry.computeVertexNormals();
  }

  private createPool(): BloodPool {
    const segments = BLOOD.poolSegments;
    const geometry = new THREE.PlaneGeometry(1, 1, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.getAttribute('position');
    if (position instanceof THREE.BufferAttribute)
      position.setUsage(THREE.DynamicDrawUsage);
    const uniforms = {
      uGrow: { value: 0 },
      uDry: { value: 0 },
      uAlpha: { value: 1 },
      uSeed: { value: 0 },
      uFlow: { value: new THREE.Vector3(0, 1, 0) },
      uFlowProgress: { value: 0 },
    };
    const material = new THREE.MeshStandardMaterial({
      roughness: 0.2,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -6,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.shared, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n${uv}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace('#include <map_fragment>', `#include <map_fragment>\n${map}`)
        .replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>\n${normal}`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>\n${roughness}`,
        );
    };
    material.customProgramCacheKey = () => 'bloodPool';
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'BloodPool';
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    mesh.visible = false;
    this.root.add(mesh);
    return {
      mesh,
      geometry,
      material,
      uniforms,
      age: 0,
      size: 1,
      growTime: 1,
      linger: 0,
      fade: 1,
      released: 0,
      holdWhile: null,
    };
  }
}
