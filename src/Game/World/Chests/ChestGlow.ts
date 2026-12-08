import * as THREE from 'three';
import fragmentShader from '../../../Shaders/Chests/glow.frag';
import vertexShader from '../../../Shaders/Chests/glow.vert';
import type { ChestGlowConfig } from '../../../Types/chests';

export default class ChestGlow {
  private static readonly RENDER_ORDER = 5; // after the opaque world, with the other glows
  private static readonly CORNERS = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const; // quad corners as uv

  private readonly config: ChestGlowConfig;
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;
  private readonly strength: THREE.IUniform<number>;
  private readonly time: THREE.IUniform<number>;

  public constructor(scene: THREE.Scene, config: ChestGlowConfig) {
    this.config = config;
    this.strength = { value: 0 };
    this.time = { value: 0 };
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uColor: { value: new THREE.Color(config.color) },
        uIntensity: this.strength,
        uTime: this.time,
        uBrightness: { value: config.brightness },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.mesh = new THREE.Mesh(ChestGlow.createGeometry(config), this.material);
    this.mesh.renderOrder = ChestGlow.RENDER_ORDER;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  public set intensity(value: number) {
    this.strength.value = value;
    this.mesh.visible = value > 0;
  }

  public placeOn(chest: THREE.Object3D): void {
    this.mesh.position.copy(chest.position);
    this.mesh.position.y += this.config.mouthHeight;
    this.mesh.rotation.y = chest.rotation.y;
  }

  public update(delta: number): void {
    if (this.mesh.visible) this.time.value += delta;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }

  private static hash(index: number): number {
    const value = Math.sin(index * 12.9898 + 4.1414) * 43758.5453;
    return value - Math.floor(value);
  }

  private static createGeometry(config: ChestGlowConfig): THREE.BufferGeometry {
    const positions: number[] = [];
    const uvs: number[] = [];
    const seeds: number[] = [];
    const cores: number[] = [];
    const indices: number[] = [];
    const corner = new THREE.Vector3();
    const side = new THREE.Vector3();
    const outward = new THREE.Vector3();

    const addQuad = (
      place: (u: number, v: number, out: THREE.Vector3) => void,
      seed: number,
      core: number,
    ): void => {
      const first = positions.length / 3;
      for (const [u, v] of ChestGlow.CORNERS) {
        place(u, v, corner);
        positions.push(corner.x, corner.y, corner.z);
        uvs.push(u, v);
        seeds.push(seed);
        cores.push(core);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    };

    for (let i = 0; i < config.shafts; i++) {
      const across = config.shafts > 1 ? (i / (config.shafts - 1)) * 2 - 1 : 0;
      const seed = ChestGlow.hash(i);
      const length = config.height * (0.55 + 0.45 * ChestGlow.hash(i + 31));
      const lean = across * config.tilt;
      const sway = (ChestGlow.hash(i + 57) - 0.5) * config.tilt * 0.5;
      const footX = across * config.spread;
      side.set(Math.cos(lean), -Math.sin(lean), 0);
      outward.set(Math.sin(lean), Math.cos(lean), Math.sin(sway)).normalize();
      addQuad(
        (u, v, target) => {
          const width = THREE.MathUtils.lerp(
            config.baseWidth,
            config.topWidth,
            v,
          );
          target
            .set(footX, 0, 0)
            .addScaledVector(side, (u - 0.5) * width)
            .addScaledVector(outward, v * length);
        },
        seed,
        0,
      );
    }

    addQuad(
      (u, v, target) => {
        target.set(
          (u - 0.5) * 2 * config.coreRadius,
          0,
          (v - 0.5) * 2 * config.coreRadius,
        );
      },
      0,
      1,
    );

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    geometry.setAttribute('aCore', new THREE.Float32BufferAttribute(cores, 1));
    geometry.setIndex(indices);
    return geometry;
  }
}
