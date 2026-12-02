import * as THREE from 'three';
import { BLOOD } from '../../../Config/blood';
import fragmentPars from '../../../Shaders/Patches/BloodPool/fragmentPars.glsl';
import map from '../../../Shaders/Patches/BloodPool/map.glsl';
import normal from '../../../Shaders/Patches/BloodPool/normal.glsl';
import roughness from '../../../Shaders/Patches/BloodPool/roughness.glsl';
import uv from '../../../Shaders/Patches/BloodPool/uv.glsl';
import vertexPars from '../../../Shaders/Patches/BloodPool/vertexPars.glsl';
import type { BloodDripConfig } from '../../../Types/blood';
import type HeightField from '../../World/Terrain/HeightField';

export default class BloodDrips {
  private static readonly PER_DROP =
    /uniform float (uGrow|uDry|uAlpha|uSeed);[^\n]*\n/g; // pool uniforms each drop carries itself
  private static readonly DROP_PARS = `varying vec4 vDrop;
#define uSeed vDrop.x
#define uGrow vDrop.y
#define uDry vDrop.z
#define uAlpha vDrop.w
`;
  private static readonly SEED_RANGE = 100;
  private static readonly FULL_TURN = Math.PI * 2;

  private readonly config: BloodDripConfig;
  private readonly heightField: HeightField;
  private readonly snowLift: () => number;
  private readonly mesh: THREE.InstancedMesh;
  private readonly drops: THREE.InstancedBufferAttribute; // seed, grow, dry, alpha per drop
  private readonly ages: Float32Array; // s since each drop fell
  private readonly sizes: Float32Array; // m across
  private readonly positions: Float32Array; // x, y, z per drop
  private readonly time: THREE.IUniform<number>;
  private readonly matrix: THREE.Matrix4;
  private readonly rotation: THREE.Quaternion;
  private readonly position: THREE.Vector3;
  private readonly scale: THREE.Vector3;
  private readonly up: THREE.Vector3;
  private next: number;
  private live: number;

  public constructor(
    scene: THREE.Scene,
    config: BloodDripConfig,
    heightField: HeightField,
    snowLift: () => number,
  ) {
    this.config = config;
    this.heightField = heightField;
    this.snowLift = snowLift;
    this.drops = new THREE.InstancedBufferAttribute(
      new Float32Array(config.count * 4),
      4,
    );
    this.drops.setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.PlaneGeometry(1, 1);
    geometry.rotateX(-Math.PI / 2);
    geometry.setAttribute('aDrop', this.drops);
    this.time = { value: 0 };
    this.mesh = new THREE.InstancedMesh(
      geometry,
      this.createMaterial(),
      config.count,
    );
    this.mesh.name = 'BloodDrips';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.ages = new Float32Array(config.count).fill(Infinity);
    this.sizes = new Float32Array(config.count);
    this.positions = new Float32Array(config.count * 3);
    this.matrix = new THREE.Matrix4();
    this.rotation = new THREE.Quaternion();
    this.position = new THREE.Vector3();
    this.scale = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.next = 0;
    this.live = 0;
  }

  public drop(x: number, z: number, scale: number): void {
    const { config } = this;
    const index = this.next;
    this.next = (this.next + 1) % config.count;
    this.ages[index] = 0;
    this.sizes[index] =
      (config.size.min + Math.random() * (config.size.max - config.size.min)) *
      scale;
    this.positions[index * 3] = x;
    this.positions[index * 3 + 1] =
      this.heightField.getHeight(x, z) + config.lift;
    this.positions[index * 3 + 2] = z;
    this.drops.setX(index, Math.random() * BloodDrips.SEED_RANGE);
    this.live = Math.max(this.live, index + 1);
    this.mesh.count = this.live;
  }

  public update(delta: number): void {
    this.time.value += delta;
    if (this.live === 0) return;
    const { config } = this;
    const lift = this.snowLift();
    for (let i = 0; i < this.live; i++) {
      const age = (this.ages[i] ?? Infinity) + delta;
      this.ages[i] = age;
      const grown = Math.min(1, age / config.growTime);
      const alpha = THREE.MathUtils.clamp(
        (config.linger - age) / config.fade,
        0,
        1,
      );
      this.drops.setY(i, 1 - (1 - grown) ** 3);
      this.drops.setZ(i, Math.min(1, age / BLOOD.ground.dryTime));
      this.drops.setW(i, alpha);
      const size = alpha > 0 ? (this.sizes[i] ?? 0) * BLOOD.poolPad : 0;
      this.position.set(
        this.positions[i * 3] ?? 0,
        (this.positions[i * 3 + 1] ?? 0) + lift,
        this.positions[i * 3 + 2] ?? 0,
      );
      this.rotation.setFromAxisAngle(
        this.up,
        (this.drops.getX(i) % 1) * BloodDrips.FULL_TURN,
      );
      this.scale.set(size, 1, size);
      this.mesh.setMatrixAt(
        i,
        this.matrix.compose(this.position, this.rotation, this.scale),
      );
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.drops.needsUpdate = true;
  }

  public setWarmUp(isOn: boolean): void {
    this.mesh.count = isOn ? Math.max(1, this.live) : this.live;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }

  private createMaterial(): THREE.MeshStandardMaterial {
    const uniforms = {
      uTime: this.time,
      uPad: { value: BLOOD.poolPad },
      uFlow: { value: new THREE.Vector3(0, 1, 0) },
      uFlowProgress: { value: 0 },
      uFlowShape: {
        value: new THREE.Vector3(
          BLOOD.flow.stretch,
          BLOOD.flow.fingers,
          BLOOD.flow.wobble,
        ),
      },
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
    const pars =
      BloodDrips.DROP_PARS + fragmentPars.replace(BloodDrips.PER_DROP, '');
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${vertexPars}\nattribute vec4 aDrop;\nvarying vec4 vDrop;`,
        )
        .replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>\n${uv}\nvDrop = aDrop;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${pars}`)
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
    material.customProgramCacheKey = () => 'bloodDrip';
    return material;
  }
}
