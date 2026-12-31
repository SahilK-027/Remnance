import * as THREE from 'three';
import { KEY_CRYSTALS } from '../../../Config/keyCrystals';
import { REGIONS } from '../../../Config/regions';
import { SHRINE_KEYS } from '../../../Config/shrineKeys';
import { SHRINES } from '../../../Config/shrines';
import outlineGlow from '../../../Shaders/Chunks/outlineGlow.glsl';
import planeNoise from '../../../Shaders/Chunks/planeNoise.glsl';
import glowFog from '../../../Shaders/Shrine/glowFog.glsl';
import driftFragment from '../../../Shaders/ShrineKeys/drift.frag';
import driftVertex from '../../../Shaders/ShrineKeys/drift.vert';
import gemFragment from '../../../Shaders/ShrineKeys/gem.frag';
import gemVertex from '../../../Shaders/ShrineKeys/gem.vert';
import glowFragment from '../../../Shaders/ShrineKeys/glow.frag';
import glowVertex from '../../../Shaders/ShrineKeys/glow.vert';
import haloFragment from '../../../Shaders/ShrineKeys/halo.frag';
import haloVertex from '../../../Shaders/ShrineKeys/halo.vert';
import melt from '../../../Shaders/ShrineKeys/melt.glsl';
import palette from '../../../Shaders/ShrineKeys/palette.glsl';
import slots from '../../../Shaders/ShrineKeys/slots.glsl';
import type { ShrineKey } from '../../../Types/shrineKeys';
import { crystalDrift } from './crystalDrift';
import { crystalGems } from './crystalGems';

export default class KeyCrystals {
  private static readonly RENDER_ORDER = 1; // after the water, so its blend does not wash over them
  private static readonly WAITING = -1;
  private static readonly GONE = 2;

  private readonly keys: readonly ShrineKey[];
  private readonly meshes: THREE.Mesh<
    THREE.BufferGeometry,
    THREE.ShaderMaterial
  >[];
  private readonly shared: {
    readonly uTime: THREE.IUniform<number>;
    readonly uPhaseStep: THREE.IUniform<number>;
    readonly uSpots: THREE.IUniform<THREE.Vector4[]>;
    readonly uTakes: THREE.IUniform<number[]>;
    readonly uPalette: THREE.IUniform<THREE.Color[]>;
  };
  private readonly far: number[]; // brightness of each distant glow
  private readonly takes: Float32Array; // per key: WAITING, 0 to 1 while taken, GONE
  private readonly flights: Float32Array; // per key: 0 at its place, 1 at Inyo
  private readonly place: THREE.Vector3;
  private readonly held: THREE.Vector3;

  public readonly group: THREE.Group;

  public constructor(keys: readonly ShrineKey[], found: ReadonlySet<number>) {
    this.keys = keys;
    this.meshes = [];
    this.place = new THREE.Vector3();
    this.held = new THREE.Vector3();
    this.far = keys.map(() => 0);
    this.flights = new Float32Array(keys.length);
    this.takes = Float32Array.from(keys, (key) =>
      found.has(key.id) ? KeyCrystals.GONE : KeyCrystals.WAITING,
    );
    this.shared = {
      uTime: { value: 0 },
      uPhaseStep: { value: KEY_CRYSTALS.phaseStep },
      uSpots: { value: keys.map(() => new THREE.Vector4()) },
      uTakes: { value: keys.map(() => 0) },
      uPalette: {
        value: KEY_CRYSTALS.palettes.flatMap(
          ({ deep, body, tip, pale, glow, shade }) =>
            [deep, body, tip, pale, glow, shade].map(
              (color) => new THREE.Color(...color),
            ),
        ),
      },
    };
    this.group = new THREE.Group();
    this.group.name = 'Shrine keys';
    this.setFarGlow();
    this.setCrystals();
    this.setDrift();
    this.update(0, this.held);
  }

  public take(index: number): void {
    if (this.takes[index] === KeyCrystals.WAITING) this.takes[index] = 0;
  }

  public fly(index: number, share: number): void {
    this.flights[index] = share;
  }

  public update(delta: number, feet: THREE.Vector3): void {
    this.shared.uTime.value += delta;
    this.held.copy(feet);
    this.held.y += SHRINE_KEYS.flyHeight;
    for (const [index, key] of this.keys.entries()) {
      let take = this.takes[index] ?? KeyCrystals.GONE;
      if (take >= 0 && take < 1) {
        take += delta / SHRINE_KEYS.takeTime;
        if (take >= 1) take = KeyCrystals.GONE;
        this.takes[index] = take;
      }
      this.setSpot(index, key, take);
      this.setFar(index, key, take, feet);
    }
  }

  public destroy(): void {
    for (const { geometry, material } of this.meshes) {
      geometry.dispose();
      material.dispose();
    }
    this.group.removeFromParent();
  }

  private setSpot(index: number, key: ShrineKey, take: number): void {
    const { hoverHeight, bob, flySize } = SHRINE_KEYS;
    const { size, phaseStep } = KEY_CRYSTALS;
    const { uTime, uSpots, uTakes } = this.shared;
    const flight = THREE.MathUtils.smoothstep(this.flights[index] ?? 0, 0, 1);
    const time = uTime.value + index * phaseStep;
    this.place
      .set(key.x, key.y + hoverHeight + Math.sin(time * 1.6) * bob, key.z)
      .lerp(this.held, flight);
    const scale =
      take === KeyCrystals.GONE
        ? 0
        : size * THREE.MathUtils.lerp(1, flySize, flight);
    const { x, y, z } = this.place;
    uSpots.value[index]?.set(x, y, z, scale);
    uTakes.value[index] = THREE.MathUtils.clamp(take, 0, 1);
  }

  private setFar(
    index: number,
    key: ShrineKey,
    take: number,
    feet: THREE.Vector3,
  ): void {
    const distance = Math.hypot(feet.x - key.x, feet.z - key.z);
    const isFar =
      take === KeyCrystals.WAITING && distance > SHRINE_KEYS.farGlowFrom;
    this.far[index] = isFar ? KEY_CRYSTALS.farGlow.opacity : 0;
  }

  private setFarGlow(): void {
    const geometry = this.createCard(1, 1);
    const colors = SHRINES.sites.map(({ color }) => new THREE.Color(color));
    this.add(
      geometry,
      this.createGlowMaterial(glowVertex, glowFragment, {
        uFar: { value: this.far },
        uSize: { value: KEY_CRYSTALS.farGlow.size },
        uRegionColors: { value: colors },
      }),
    );
  }

  private setCrystals(): void {
    const { halo, spin } = KEY_CRYSTALS;
    const { geometry, outlines } = crystalGems(this.keys.length);
    const reach = (pick: (outline: THREE.Vector4) => number): number =>
      Math.max(...outlines.map(pick)) + halo.reach;
    const width = reach(({ x }) => x) * 2;
    const height = Math.max(
      reach(({ y }) => y),
      reach(({ z }) => -z),
    );
    this.add(
      this.createCard(width, height * 2),
      this.createGlowMaterial(
        haloVertex,
        `${planeNoise}\n${outlineGlow}\n${melt}\n${palette}\n${haloFragment}`,
        {
          uOutlines: { value: outlines },
          uReach: { value: halo.reach },
          uStrength: { value: halo.strength },
        },
      ),
    );
    const material = this.createMaterial(
      gemVertex,
      `${planeNoise}\n${melt}\n${palette}\n${gemFragment}`,
      { uSpin: { value: spin } },
    );
    material.side = THREE.DoubleSide;
    this.add(geometry, material);
  }

  private setDrift(): void {
    const material = this.createMaterial(
      `${palette}\n${driftVertex}`,
      driftFragment,
      {},
    );
    material.side = THREE.DoubleSide;
    material.transparent = true;
    material.depthWrite = false;
    this.add(crystalDrift(this.keys.length), material);
  }

  private add(
    geometry: THREE.BufferGeometry,
    material: THREE.ShaderMaterial,
  ): void {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = KeyCrystals.RENDER_ORDER;
    this.meshes.push(mesh);
    this.group.add(mesh);
  }

  private createCard(
    width: number,
    height: number,
  ): THREE.InstancedBufferGeometry {
    const card = new THREE.PlaneGeometry(width, height);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(card.getIndex());
    geometry.setAttribute('position', card.getAttribute('position'));
    geometry.setAttribute('uv', card.getAttribute('uv'));
    geometry.instanceCount = this.keys.length;
    return geometry;
  }

  private createGlowMaterial(
    vertexShader: string,
    fragment: string,
    uniforms: Record<string, THREE.IUniform>,
  ): THREE.ShaderMaterial {
    const material = this.createMaterial(
      vertexShader,
      `${glowFog}\n${fragment}`,
      { ...uniforms, uFogFloor: { value: SHRINE_KEYS.fogFloor } },
    );
    material.transparent = true;
    material.depthWrite = false;
    material.blending = THREE.CustomBlending;
    material.blendSrc = THREE.OneFactor;
    material.blendDst = THREE.OneFactor;
    return material;
  }

  private createMaterial(
    vertexShader: string,
    fragmentShader: string,
    uniforms: Record<string, THREE.IUniform>,
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        ...this.shared,
        ...uniforms,
      },
      defines: {
        KEYS: this.keys.length,
        KEYS_PER_REGION: SHRINE_KEYS.perRegion,
        REGIONS: REGIONS.names.length,
      },
      vertexShader: `${slots}\n${vertexShader}`,
      fragmentShader,
      fog: true,
    });
  }
}
