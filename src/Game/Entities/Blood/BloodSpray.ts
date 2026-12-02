import * as THREE from 'three';
import { BLOOD } from '../../../Config/blood';
import { WATER } from '../../../Config/water';
import begin from '../../../Shaders/Patches/BloodSpray/begin.glsl';
import beginNormal from '../../../Shaders/Patches/BloodSpray/beginNormal.glsl';
import color from '../../../Shaders/Patches/BloodSpray/color.glsl';
import fragmentPars from '../../../Shaders/Patches/BloodSpray/fragmentPars.glsl';
import roughness from '../../../Shaders/Patches/BloodSpray/roughness.glsl';
import vertexPars from '../../../Shaders/Patches/BloodSpray/vertexPars.glsl';
import type { BloodDrop } from '../../../Types/blood';
import type HeightField from '../../World/Terrain/HeightField';

export default class BloodSpray {
  private static readonly BACK = 0.8; // share of the arrow direction thrown back out of the wound
  private static readonly LANDING = 0.02; // m above the ground where a falling drop ends
  private static readonly FALLING_GRAVITY = 2; // m/s², drops pulled harder than this end on the ground
  private static readonly STREAK = 0.03; // s of motion a fast drop stretches over
  private static readonly MAX_STREAK = 0.22; // m

  private readonly heightField: HeightField;
  private readonly drops: BloodDrop[];
  private readonly free: BloodDrop[];
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly positions: THREE.InstancedBufferAttribute;
  private readonly velocities: THREE.InstancedBufferAttribute;
  private readonly colors: THREE.InstancedBufferAttribute;
  private readonly shapes: THREE.InstancedBufferAttribute; // width, length, alpha, 0 drop or 1 mist
  private readonly tint: THREE.Color;

  public readonly mesh: THREE.Mesh;
  public readonly material: THREE.MeshStandardMaterial;

  public constructor(parent: THREE.Object3D, heightField: HeightField) {
    this.heightField = heightField;
    this.drops = [];
    this.free = [];
    this.tint = new THREE.Color();
    const max = BLOOD.spray.maxParticles;
    this.positions = BloodSpray.dynamic(max, 3);
    this.velocities = BloodSpray.dynamic(max, 3);
    this.colors = BloodSpray.dynamic(max, 3);
    this.shapes = BloodSpray.dynamic(max, 4);
    this.geometry = this.createGeometry();
    this.material = this.createMaterial();
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'BloodSpray';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  public get count(): number {
    return this.drops.length;
  }

  public spawn(point: THREE.Vector3, direction: THREE.Vector3): void {
    const config = BLOOD.spray;
    const tint = this.tint.set(config.color);
    const backX = -direction.x * BloodSpray.BACK;
    const backY = Math.max(-direction.y * BloodSpray.BACK, 0) + config.up;
    const backZ = -direction.z * BloodSpray.BACK;
    for (let i = 0; i < config.drops; i++) {
      const drop = this.take();
      if (!drop) break;
      const through = Math.random() < config.through;
      const vx =
        (through ? direction.x : backX) +
        (Math.random() * 2 - 1) * config.spread;
      const vy =
        (through ? direction.y * 0.5 : backY) +
        (Math.random() * 2 - 1) * config.spread * 0.6;
      const vz =
        (through ? direction.z : backZ) +
        (Math.random() * 2 - 1) * config.spread;
      const length = Math.hypot(vx, vy, vz) || 1;
      const speed = THREE.MathUtils.lerp(
        config.speed.min,
        config.speed.max,
        Math.random(),
      );
      const shade = 0.8 + Math.random() * 0.35;
      Object.assign(drop, {
        x: point.x,
        y: point.y,
        z: point.z,
        vx: (vx / length) * speed,
        vy: (vy / length) * speed,
        vz: (vz / length) * speed,
        isMist: false,
        age: 0,
        life: config.dropLife * (0.7 + Math.random() * 0.6),
        width: THREE.MathUtils.lerp(
          config.dropSize.min,
          config.dropSize.max,
          Math.random(),
        ),
        grow: 1,
        gravity: config.gravity,
        drag: config.drag,
        alpha: 1,
        red: tint.r * shade,
        green: tint.g * shade,
        blue: tint.b * shade,
      });
    }
    for (let i = 0; i < config.mist; i++) {
      const drop = this.take();
      if (!drop) break;
      const speed = config.mistSpeed * (0.5 + Math.random());
      const shade = (0.85 + Math.random() * 0.3) * 0.8;
      Object.assign(drop, {
        x: point.x + (Math.random() - 0.5) * 0.05,
        y: point.y + (Math.random() - 0.5) * 0.05,
        z: point.z + (Math.random() - 0.5) * 0.05,
        vx: (backX + (Math.random() - 0.5) * 1.2) * speed,
        vy: (backY * 0.5 + (Math.random() - 0.5) * 0.6) * speed,
        vz: (backZ + (Math.random() - 0.5) * 1.2) * speed,
        isMist: true,
        age: 0,
        life: config.mistLife * (0.75 + Math.random() * 0.5),
        width: config.mistSize * (0.7 + Math.random() * 0.6),
        grow: config.mistGrow,
        gravity: config.mistSink,
        drag: config.mistDrag,
        alpha: config.mistAlpha,
        red: tint.r * shade,
        green: tint.g * shade,
        blue: tint.b * shade,
      });
    }
  }

  public clear(): void {
    this.free.push(...this.drops);
    this.drops.length = 0;
  }

  public update(delta: number): void {
    const positions = this.positions.array;
    const velocities = this.velocities.array;
    const colors = this.colors.array;
    const shapes = this.shapes.array;
    let count = 0;
    for (let i = 0; i < this.drops.length; i++) {
      const drop = this.drops[i];
      if (!drop) continue;
      if (this.step(drop, delta)) {
        this.free.push(drop);
        const last = this.drops.pop();
        if (last && last !== drop) this.drops[i] = last;
        i--;
        continue;
      }
      const offset3 = count * 3;
      positions[offset3] = drop.x;
      positions[offset3 + 1] = drop.y;
      positions[offset3 + 2] = drop.z;
      velocities[offset3] = drop.vx;
      velocities[offset3 + 1] = drop.vy;
      velocities[offset3 + 2] = drop.vz;
      colors[offset3] = drop.red;
      colors[offset3 + 1] = drop.green;
      colors[offset3 + 2] = drop.blue;
      BloodSpray.writeShape(drop, shapes, count * 4);
      count++;
    }
    this.geometry.instanceCount = count;
    this.mesh.visible = count > 0;
    if (count === 0) return;
    this.positions.needsUpdate = true;
    this.velocities.needsUpdate = true;
    this.colors.needsUpdate = true;
    this.shapes.needsUpdate = true;
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  private take(): BloodDrop | null {
    if (this.drops.length >= BLOOD.spray.maxParticles) return null;
    const drop = this.free.pop() ?? BloodSpray.createDrop();
    this.drops.push(drop);
    return drop;
  }

  private step(drop: BloodDrop, delta: number): boolean {
    drop.age += delta;
    if (drop.age >= drop.life) return true;
    const damping = Math.exp(-drop.drag * delta);
    drop.vx *= damping;
    drop.vz *= damping;
    drop.vy = drop.vy * damping - drop.gravity * delta;
    drop.x += drop.vx * delta;
    drop.y += drop.vy * delta;
    drop.z += drop.vz * delta;
    if (
      drop.isMist ||
      drop.gravity <= BloodSpray.FALLING_GRAVITY ||
      drop.vy >= 0
    )
      return false;
    const floor = Math.max(
      this.heightField.getHeight(drop.x, drop.z),
      WATER.level,
    );
    return drop.y < floor + BloodSpray.LANDING;
  }

  private createGeometry(): THREE.InstancedBufferGeometry {
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    geometry.setAttribute('uv', quad.getAttribute('uv'));
    geometry.setAttribute('normal', quad.getAttribute('normal'));
    geometry.setAttribute('aDropPosition', this.positions);
    geometry.setAttribute('aDropVelocity', this.velocities);
    geometry.setAttribute('aDropColor', this.colors);
    geometry.setAttribute('aDropShape', this.shapes);
    geometry.instanceCount = 0;
    quad.dispose();
    return geometry;
  }

  private createMaterial(): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({
      roughness: 0.2,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace('#include <beginnormal_vertex>', beginNormal)
        .replace('#include <begin_vertex>', begin);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n${color}`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>\n${roughness}`,
        );
    };
    material.customProgramCacheKey = () => 'bloodSpray';
    return material;
  }

  private static writeShape(
    drop: BloodDrop,
    shapes: THREE.TypedArray,
    offset: number,
  ): void {
    const progress = drop.age / drop.life;
    if (drop.isMist) {
      const eased = 1 - (1 - progress) * (1 - progress);
      const width = drop.width * (1 + (drop.grow - 1) * eased);
      shapes[offset] = width;
      shapes[offset + 1] = width;
      shapes[offset + 2] = drop.alpha * (1 - progress) * (1 - progress);
      shapes[offset + 3] = 1;
      return;
    }
    const speed = Math.hypot(drop.vx, drop.vy, drop.vz);
    const width = drop.width * (1 - progress * 0.35);
    shapes[offset] = width;
    shapes[offset + 1] =
      width + Math.min(speed * BloodSpray.STREAK, BloodSpray.MAX_STREAK);
    shapes[offset + 2] = progress < 0.75 ? 1 : 1 - (progress - 0.75) / 0.25;
    shapes[offset + 3] = 0;
  }

  private static dynamic(
    count: number,
    itemSize: number,
  ): THREE.InstancedBufferAttribute {
    return new THREE.InstancedBufferAttribute(
      new Float32Array(count * itemSize),
      itemSize,
    ).setUsage(THREE.DynamicDrawUsage);
  }

  private static createDrop(): BloodDrop {
    return {
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      isMist: false,
      age: 0,
      life: 1,
      width: 0,
      grow: 1,
      gravity: 0,
      drag: 0,
      alpha: 1,
      red: 0,
      green: 0,
      blue: 0,
    };
  }
}
