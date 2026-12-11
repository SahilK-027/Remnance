import * as THREE from 'three';
import { SHRINE_KEYS } from '../../../Config/shrineKeys';
import { SHRINES } from '../../../Config/shrines';
import glowFog from '../../../Shaders/Shrine/glowFog.glsl';
import glowFragment from '../../../Shaders/ShrineKeys/glow.frag';
import glowVertex from '../../../Shaders/ShrineKeys/glow.vert';
import orbFragment from '../../../Shaders/ShrineKeys/orb.frag';
import orbVertex from '../../../Shaders/ShrineKeys/orb.vert';
import solidFragment from '../../../Shaders/ShrineKeys/solid.frag';
import solidVertex from '../../../Shaders/ShrineKeys/solid.vert';
import sparkleFragment from '../../../Shaders/ShrineKeys/sparkle.frag';
import sparkleVertex from '../../../Shaders/ShrineKeys/sparkle.vert';
import type { ShrineKey } from '../../../Types/shrineKeys';
import { seededRandom } from '../../Utils/random';

export default class KeyOrbs {
  private static readonly RENDER_ORDER = 1; // after the water, so its blend does not wash over the orbs
  private static readonly GEM_GAIN = 1.7;
  private static readonly RING_GAIN = 1.3;
  private static readonly RING_ALPHA = 0.55;
  private static readonly HALO_SIZE = 2.5; // orb units
  private static readonly HALO_ALPHA = 0.55;
  private static readonly FAR_SIZE = 8; // orb units
  private static readonly FAR_ALPHA = 0.14;
  private static readonly SPARK_SCALE = 110;
  private static readonly PHASE_STEP = 2.1; // rad between keys

  private readonly keys: readonly ShrineKey[];
  private readonly geometries: THREE.BufferGeometry[];
  private readonly materials: THREE.ShaderMaterial[];
  private readonly time: THREE.IUniform<number>;
  private readonly orbs: THREE.InstancedMesh;
  private readonly gems: THREE.InstancedMesh;
  private readonly rings: THREE.InstancedMesh; // two per key
  private readonly glows: THREE.InstancedMesh; // halo and far glow per key
  private readonly orbTake: THREE.InstancedBufferAttribute;
  private readonly gemAlpha: THREE.InstancedBufferAttribute;
  private readonly ringAlpha: THREE.InstancedBufferAttribute;
  private readonly glowAlpha: THREE.InstancedBufferAttribute;
  private readonly sparkTake: THREE.BufferAttribute;
  private readonly takes: Float32Array; // per key: -1 waiting, 0 to 1 taking, 2 gone
  private readonly matrix: THREE.Matrix4;
  private readonly rotation: THREE.Quaternion;
  private readonly euler: THREE.Euler;
  private readonly position: THREE.Vector3;
  private readonly scale: THREE.Vector3;
  private elapsed: number; // s

  public readonly group: THREE.Group;

  public constructor(keys: readonly ShrineKey[], found: ReadonlySet<number>) {
    this.keys = keys;
    this.geometries = [];
    this.materials = [];
    this.time = { value: 0 };
    this.matrix = new THREE.Matrix4();
    this.rotation = new THREE.Quaternion();
    this.euler = new THREE.Euler();
    this.position = new THREE.Vector3();
    this.scale = new THREE.Vector3();
    this.elapsed = 0;
    this.takes = new Float32Array(keys.length);
    for (const [index, key] of keys.entries()) {
      this.takes[index] = found.has(key.id) ? 2 : -1;
    }
    const count = keys.length;
    this.orbs = this.createMesh(
      new THREE.SphereGeometry(0.58, 32, 24),
      this.createMaterial(orbVertex, orbFragment, {}),
      count,
    );
    const gem = new THREE.OctahedronGeometry(0.2, 0);
    gem.scale(0.8, 1.5, 0.8);
    this.gems = this.createMesh(
      gem,
      this.createMaterial(solidVertex, solidFragment, {
        uGain: { value: KeyOrbs.GEM_GAIN },
      }),
      count,
    );
    this.rings = this.createMesh(
      new THREE.TorusGeometry(0.8, 0.011, 6, 72),
      this.createMaterial(solidVertex, solidFragment, {
        uGain: { value: KeyOrbs.RING_GAIN },
      }),
      count * 2,
    );
    this.glows = this.createMesh(
      new THREE.PlaneGeometry(1, 1),
      this.createMaterial(glowVertex, glowFragment, {}),
      count * 2,
    );
    this.orbTake = KeyOrbs.attribute(this.orbs, 'aTake', count);
    const phases = KeyOrbs.attribute(this.orbs, 'aPhase', count);
    this.gemAlpha = KeyOrbs.attribute(this.gems, 'aAlpha', count);
    this.ringAlpha = KeyOrbs.attribute(this.rings, 'aAlpha', count * 2);
    this.glowAlpha = KeyOrbs.attribute(this.glows, 'aAlpha', count * 2);
    const color = new THREE.Color();
    for (const [index, key] of keys.entries()) {
      phases.setX(index, index * KeyOrbs.PHASE_STEP);
      color.set(SHRINES.sites[key.region]?.color ?? 0xffffff);
      this.orbs.setColorAt(index, color);
      this.gems.setColorAt(index, color);
      for (const slot of [index * 2, index * 2 + 1]) {
        this.rings.setColorAt(slot, color);
        this.glows.setColorAt(slot, color);
      }
    }
    const sparkles = this.createSparkles();
    this.sparkTake = sparkles.geometry.getAttribute(
      'aTake',
    ) as THREE.BufferAttribute;
    this.group = new THREE.Group();
    this.group.name = 'Shrine keys';
    for (const object of [
      this.glows,
      this.orbs,
      this.gems,
      this.rings,
      sparkles,
    ]) {
      object.frustumCulled = false;
      object.renderOrder = KeyOrbs.RENDER_ORDER;
      this.group.add(object);
    }
    this.update(0, new THREE.Vector3());
  }

  public take(index: number): void {
    if (this.takes[index] === -1) this.takes[index] = 0;
  }

  public update(delta: number, focus: THREE.Vector3): void {
    this.elapsed += delta;
    this.time.value = this.elapsed;
    const { takeTime, sparkles } = SHRINE_KEYS;
    for (const [index, key] of this.keys.entries()) {
      let take = this.takes[index] ?? 2;
      if (take >= 0 && take < 1) {
        take = Math.min(1, take + delta / takeTime);
        this.takes[index] = take >= 1 ? 2 : take;
        this.sparkTake.array.fill(
          KeyOrbs.ease(take),
          index * sparkles,
          (index + 1) * sparkles,
        );
        this.sparkTake.needsUpdate = true;
      }
      this.place(index, key, take, focus);
    }
    for (const attribute of [
      this.orbTake,
      this.gemAlpha,
      this.ringAlpha,
      this.glowAlpha,
    ])
      attribute.needsUpdate = true;
    for (const mesh of [this.orbs, this.gems, this.rings, this.glows])
      mesh.instanceMatrix.needsUpdate = true;
  }

  public destroy(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.group.removeFromParent();
  }

  private place(
    index: number,
    key: ShrineKey,
    take: number,
    focus: THREE.Vector3,
  ): void {
    const { hoverHeight, bob, orbScale, farGlowFrom } = SHRINE_KEYS;
    const isGone = take >= 2;
    const eased = isGone ? 1 : take < 0 ? 0 : KeyOrbs.ease(take);
    const left = isGone ? 0 : take < 0 ? 1 : 1 - take;
    const phase = index * KeyOrbs.PHASE_STEP;
    const time = this.elapsed + phase;
    const size = isGone ? 0 : orbScale * (1 + eased * 0.7);
    this.position.set(
      key.x,
      key.y + hoverHeight + Math.sin(time * 1.6) * bob,
      key.z,
    );
    this.orbTake.setX(index, eased);
    this.setInstance(this.orbs, index, size, 0, 0, 0);
    this.gemAlpha.setX(index, left);
    this.setInstance(
      this.gems,
      index,
      size * (1 + eased * 2.4),
      0,
      time * 1.4,
      Math.sin(time * 0.9) * 0.25,
    );
    this.ringAlpha.setX(index * 2, KeyOrbs.RING_ALPHA * left);
    this.ringAlpha.setX(index * 2 + 1, KeyOrbs.RING_ALPHA * left);
    this.setInstance(
      this.rings,
      index * 2,
      size * (1 + eased * 1.2),
      1.15,
      time * 0.7,
      0.3,
    );
    this.setInstance(
      this.rings,
      index * 2 + 1,
      size * (1.18 + eased * 1.6),
      0.35,
      -time * 0.5,
      -0.9,
    );
    const breathe = 1 + 0.07 * Math.sin(time * 2.2);
    const flash = Math.min(
      1,
      KeyOrbs.HALO_ALPHA * (1 - take * take) + 0.9 * Math.exp(-take * 9),
    );
    this.glowAlpha.setX(
      index * 2,
      isGone ? 0 : take < 0 ? KeyOrbs.HALO_ALPHA : flash,
    );
    this.setInstance(
      this.glows,
      index * 2,
      size * KeyOrbs.HALO_SIZE * (take < 0 ? breathe : 1 + eased * 1.6),
      0,
      0,
      0,
    );
    const isFar =
      Math.hypot(focus.x - key.x, focus.z - key.z) > farGlowFrom && !isGone;
    this.glowAlpha.setX(index * 2 + 1, isFar ? KeyOrbs.FAR_ALPHA * left : 0);
    this.setInstance(
      this.glows,
      index * 2 + 1,
      size * KeyOrbs.FAR_SIZE,
      0,
      0,
      0,
    );
  }

  private setInstance(
    mesh: THREE.InstancedMesh,
    slot: number,
    size: number,
    tiltX: number,
    turnY: number,
    tiltZ: number,
  ): void {
    this.euler.set(tiltX, turnY, tiltZ);
    this.rotation.setFromEuler(this.euler);
    this.scale.setScalar(size);
    this.matrix.compose(this.position, this.rotation, this.scale);
    mesh.setMatrixAt(slot, this.matrix);
  }

  private createSparkles(): THREE.Points {
    const { sparkles, seed, hoverHeight, bob, orbScale } = SHRINE_KEYS;
    const random = seededRandom(seed);
    const total = this.keys.length * sparkles;
    const centres = new Float32Array(total * 3);
    const seeds = new Float32Array(total * 4);
    const sizes = new Float32Array(total);
    const takes = new Float32Array(total);
    const phases = new Float32Array(total);
    const colors = new Float32Array(total * 3);
    const color = new THREE.Color();
    for (const [index, key] of this.keys.entries()) {
      color.set(SHRINES.sites[key.region]?.color ?? 0xffffff);
      const gone = this.takes[index] === 2 ? 1 : 0;
      for (let spark = 0; spark < sparkles; spark++) {
        const at = index * sparkles + spark;
        centres.set([key.x, key.y, key.z], at * 3);
        colors.set([color.r, color.g, color.b], at * 3);
        seeds.set(
          [
            random() * Math.PI * 2,
            0.7 + random() * 0.9,
            random(),
            (0.35 + random() * 0.8) * (random() < 0.5 ? -1 : 1),
          ],
          at * 4,
        );
        sizes[at] = 0.5 + random() * 0.9;
        takes[at] = gone;
        phases[at] = index * KeyOrbs.PHASE_STEP;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(total * 3), 3),
    );
    geometry.setAttribute('aCentre', new THREE.BufferAttribute(centres, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aTake', new THREE.BufferAttribute(takes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    this.geometries.push(geometry);
    const material = this.createMaterial(sparkleVertex, sparkleFragment, {
      uHover: { value: hoverHeight },
      uBob: { value: bob },
      uOrbScale: { value: orbScale },
      uScale: { value: KeyOrbs.SPARK_SCALE },
    });
    return new THREE.Points(geometry, material);
  }

  private createMesh(
    geometry: THREE.BufferGeometry,
    material: THREE.ShaderMaterial,
    count: number,
  ): THREE.InstancedMesh {
    this.geometries.push(geometry);
    return new THREE.InstancedMesh(geometry, material, count);
  }

  private createMaterial(
    vertexShader: string,
    fragment: string,
    uniforms: Record<string, THREE.IUniform>,
  ): THREE.ShaderMaterial {
    const material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      vertexShader,
      fragmentShader: `${glowFog}\n${fragment}`,
      fog: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    });
    Object.assign(material.uniforms, uniforms, {
      uTime: this.time,
      uFogFloor: { value: SHRINE_KEYS.fogFloor },
    });
    this.materials.push(material);
    return material;
  }

  private static attribute(
    mesh: THREE.InstancedMesh,
    name: string,
    count: number,
  ): THREE.InstancedBufferAttribute {
    const attribute = new THREE.InstancedBufferAttribute(
      new Float32Array(count),
      1,
    );
    mesh.geometry.setAttribute(name, attribute);
    return attribute;
  }

  private static ease(take: number): number {
    return 1 - (1 - take) * (1 - take);
  }
}
