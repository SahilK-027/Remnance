import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHRINE_EFFECTS, SHRINE_RENDER_ORDER } from '../../../Config/shrines';
import emberFragment from '../../../Shaders/Shrine/ember.frag';
import flameFragment from '../../../Shaders/Shrine/flame.frag';
import flameVertex from '../../../Shaders/Shrine/flame.vert';
import haloFragment from '../../../Shaders/Shrine/halo.frag';
import haloVertex from '../../../Shaders/Shrine/halo.vert';
import landingFragment from '../../../Shaders/Shrine/landing.frag';
import moteFragment from '../../../Shaders/Shrine/mote.frag';
import moteVertex from '../../../Shaders/Shrine/mote.vert';
import noise from '../../../Shaders/Shrine/noise.glsl';
import particleVertex from '../../../Shaders/Shrine/particle.vert';
import poolFragment from '../../../Shaders/Shrine/pool.frag';
import portalFragment from '../../../Shaders/Shrine/portal.frag';
import screenFragment from '../../../Shaders/Shrine/screen.frag';
import shaftFragment from '../../../Shaders/Shrine/shaft.frag';
import shaftVertex from '../../../Shaders/Shrine/shaft.vert';
import shieldFragment from '../../../Shaders/Shrine/shield.frag';
import smokeFragment from '../../../Shaders/Shrine/smoke.frag';
import surfaceVertex from '../../../Shaders/Shrine/surface.vert';
import waterFragment from '../../../Shaders/Shrine/water.frag';
import waterVertex from '../../../Shaders/Shrine/water.vert';
import waves from '../../../Shaders/Shrine/waves.glsl';
import type { ShrineParticles, ShrineSurface } from '../../../Types/shrines';
import { meshesOf } from '../../Utils/gltf';
import ShrineMirror from './ShrineMirror';
import ShrineRefraction from './ShrineRefraction';

export default class ShrineEffects {
  private static readonly IDLE_HIT = -100; // hit slot time that never shows

  private readonly noise: THREE.Texture;
  private readonly time: THREE.IUniform<number>; // s since the hall opened, drives every shrine shader
  private readonly waveTime: THREE.IUniform<number>; // s, slowed so the pool stays calm
  private readonly theme: THREE.Color;
  private readonly flameBody: THREE.Color;
  private readonly flameCore: THREE.Color;
  private readonly shieldHits: THREE.Vector4[]; // xyz world hit point, w hall time it landed
  private shieldHitSlot: number;
  private readonly owned: THREE.ShaderMaterial[]; // effect materials not in the surface map
  private readonly geometries: THREE.BufferGeometry[];
  private readonly meshes: (THREE.InstancedMesh | THREE.Points)[];

  public readonly group: THREE.Group;
  public readonly mirror: ShrineMirror; // planar reflection the pool samples
  public readonly refraction: ShrineRefraction; // the hall under the pool, bent by the ripples
  public readonly materials: Map<ShrineSurface, THREE.ShaderMaterial>; // animated stand-ins for the placeholder surfaces

  public constructor(noise: THREE.Texture, lightShafts: GLTF) {
    this.noise = noise;
    this.mirror = new ShrineMirror();
    this.refraction = new ShrineRefraction();
    this.time = { value: 0 };
    this.shieldHits = Array.from(
      { length: SHRINE_EFFECTS.shield.hitSlots },
      () => new THREE.Vector4(0, 0, 0, ShrineEffects.IDLE_HIT),
    );
    this.shieldHitSlot = 0;
    this.waveTime = { value: 0 };
    this.theme = new THREE.Color(SHRINE_EFFECTS.theme);
    this.flameBody = new THREE.Color(SHRINE_EFFECTS.flame.body);
    this.flameCore = new THREE.Color(SHRINE_EFFECTS.flame.core);
    this.owned = [];
    this.geometries = [];
    this.meshes = [];
    this.group = new THREE.Group();
    this.materials = this.createSurfaceMaterials();

    this.setShafts(lightShafts);
  }

  public addFlames(points: readonly THREE.Vector3[]): void {
    if (points.length === 0) return;
    const { width, height } = SHRINE_EFFECTS.flame;
    this.addFlameBillboards(points, width, height);

    this.addParticles(
      points,
      SHRINE_EFFECTS.embers,
      emberFragment,
      { uBody: { value: this.flameBody }, uCore: { value: this.flameCore } },
      true,
    );
    this.addParticles(
      points,
      SHRINE_EFFECTS.smoke,
      smokeFragment,
      { uColor: { value: new THREE.Color(SHRINE_EFFECTS.smoke.color) } },
      false,
    );
  }

  public addMotes(bounds: THREE.Box3): void {
    const { count, brightness, inset, floorLift, speed } = SHRINE_EFFECTS.motes;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 2);
    const min = bounds.min.clone().addScalar(inset);
    const size = bounds.getSize(new THREE.Vector3()).subScalar(inset * 2);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = min.x + Math.random() * size.x;
      positions[i * 3 + 1] = bounds.min.y + floorLift + Math.random() * size.y;
      positions[i * 3 + 2] = min.z + Math.random() * size.z;
      seeds[i * 2] = Math.random() * Math.PI * 2;
      seeds[i * 2 + 1] = speed.min + Math.random() * speed.span;
    }
    const geometry = this.keep(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 2));
    const material = this.own(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: this.time,
          uColor: { value: this.theme.clone().multiplyScalar(brightness) },
        },
        vertexShader: moteVertex,
        fragmentShader: moteFragment,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const motes = new THREE.Points(geometry, material);
    motes.frustumCulled = false;
    this.add(motes);
  }

  public addLanterns(
    flames: readonly THREE.Vector3[],
    cores: readonly THREE.Vector3[],
    bases: readonly THREE.Vector3[],
  ): void {
    if (cores.length === 0) return;
    const {
      flameWidth,
      flameHeight,
      halo,
      haloSize,
      haloOpacity,
      pool,
      poolSize,
      poolOpacity,
    } = SHRINE_EFFECTS.lantern;
    this.addFlameBillboards(flames, flameWidth, flameHeight);
    const glow = (
      vertex: string,
      fragment: string,
      color: number,
      size: number,
      opacity: number,
    ): THREE.ShaderMaterial =>
      this.own(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: this.time,
            uColor: { value: new THREE.Color(color) },
            uSize: { value: size },
            uOpacity: { value: opacity },
          },
          vertexShader: vertex,
          fragmentShader: fragment,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
    const plane = this.keep(new THREE.PlaneGeometry(1, 1));
    const halos = new THREE.InstancedMesh(
      plane,
      glow(haloVertex, haloFragment, halo, haloSize, haloOpacity),
      cores.length,
    );
    const floor = this.keep(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    );
    const pools = new THREE.InstancedMesh(
      floor,
      glow(surfaceVertex, poolFragment, pool, poolSize, poolOpacity),
      bases.length,
    );
    const matrix = new THREE.Matrix4();
    const scale = new THREE.Vector3(poolSize, 1, poolSize);
    const turn = new THREE.Quaternion();
    cores.forEach((point, index) => {
      halos.setMatrixAt(index, matrix.makeTranslation(point));
    });
    bases.forEach((point, index) => {
      const lifted = point
        .clone()
        .setY(point.y + SHRINE_EFFECTS.flame.poolLift);
      pools.setMatrixAt(index, matrix.compose(lifted, turn, scale));
    });
    for (const mesh of [halos, pools]) {
      mesh.frustumCulled = false;
      mesh.renderOrder = SHRINE_RENDER_ORDER.glow;
      this.add(mesh);
    }
  }

  public setShieldSpan(bottom: number, height: number): void {
    const shield = this.materials.get('veil');
    if (!shield) return;
    (shield.uniforms.uBottom as THREE.IUniform<number>).value = bottom;
    (shield.uniforms.uHeight as THREE.IUniform<number>).value = height;
  }

  public setShieldBreak(amount: number): void {
    const shield = this.materials.get('veil');
    if (shield)
      (shield.uniforms.uBreak as THREE.IUniform<number>).value = amount;
  }

  public shieldImpact(point: THREE.Vector3): void {
    const slot = this.shieldHits[this.shieldHitSlot];
    if (!slot) return;
    slot.set(point.x, point.y, point.z, this.time.value);
    this.shieldHitSlot = (this.shieldHitSlot + 1) % this.shieldHits.length;
  }

  public update(delta: number): void {
    this.time.value += delta;
    this.waveTime.value += delta * SHRINE_EFFECTS.water.waves.timeScale;
  }

  public destroy(): void {
    this.group.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.owned) material.dispose();
    this.mirror.destroy();
    this.refraction.destroy();
    for (const material of this.materials.values()) material.dispose();
    for (const mesh of this.meshes)
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
  }

  private addFlameBillboards(
    points: readonly THREE.Vector3[],
    width: number,
    height: number,
  ): void {
    const flameMaterial = this.own(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: this.time,
          uSize: { value: new THREE.Vector2(width, height) },
          uBody: { value: this.flameBody },
          uCore: { value: this.flameCore },
        },
        vertexShader: flameVertex,
        fragmentShader: noise + flameFragment,
        transparent: true,
        depthWrite: false,
      }),
    );
    const plane = this.keep(new THREE.PlaneGeometry(1, 1));
    const flames = new THREE.InstancedMesh(plane, flameMaterial, points.length);
    const matrix = new THREE.Matrix4();
    points.forEach((point, index) => {
      flames.setMatrixAt(index, matrix.makeTranslation(point));
    });
    flames.frustumCulled = false;
    flames.renderOrder = SHRINE_RENDER_ORDER.glow;
    this.add(flames);
  }

  private addParticles(
    points: readonly THREE.Vector3[],
    settings: ShrineParticles,
    fragment: string,
    uniforms: Record<string, THREE.IUniform>,
    isEmber: boolean,
  ): void {
    const { perFlame, start, rise, drift, size, speed } = settings;
    const count = points.length * perFlame;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    let index = 0;
    for (const point of points) {
      for (let k = 0; k < perFlame; k++, index++) {
        positions.set([point.x, point.y + start, point.z], index * 3);
        seeds.set(
          [
            Math.random(),
            speed.min + Math.random() * speed.span,
            Math.random() * Math.PI * 2,
          ],
          index * 3,
        );
      }
    }
    const geometry = this.keep(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    const material = this.own(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: this.time,
          uRise: { value: rise },
          uDrift: { value: drift },
          uSize: { value: new THREE.Vector2(...size) },
          ...uniforms,
        },
        defines: isEmber ? { EMBER: '' } : {},
        vertexShader: particleVertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        ...(isEmber ? { blending: THREE.AdditiveBlending } : {}),
      }),
    );
    const particles = new THREE.Points(geometry, material);
    particles.frustumCulled = false;
    particles.renderOrder = SHRINE_RENDER_ORDER.particles;
    this.add(particles);
  }

  private createSurfaceMaterials(): Map<ShrineSurface, THREE.ShaderMaterial> {
    const { water, shield, landing, screen, portal } = SHRINE_EFFECTS;
    const surface = (
      fragment: string,
      uniforms: Record<string, THREE.IUniform>,
      additive = false,
      side: THREE.Side = THREE.DoubleSide,
    ): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: this.time, ...uniforms },
        vertexShader: surfaceVertex,
        fragmentShader: noise + fragment,
        side,
        ...(additive
          ? {
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
            }
          : {}),
      });
    const surfaces = new Map<ShrineSurface, THREE.ShaderMaterial>([
      [
        'water',
        surface(waves + waterFragment, {
          uColor: { value: new THREE.Color(water.color) },
          uOpacity: { value: water.opacity },
          uPerlinNoise: { value: this.noise },
          uMirrorMap: { value: this.mirror.renderTarget.texture },
          uMirrorMatrix: { value: this.mirror.textureMatrix },
          uMirrorValid: this.mirror.valid,
          uReflection: {
            value: new THREE.Vector4(
              water.reflection.strength,
              water.reflection.fresnelPower,
              water.reflection.fresnelMin,
              water.reflection.distortion,
            ),
          },
          uNormal: {
            value: new THREE.Vector3(
              water.normals.scale,
              water.normals.speed * water.timeRate,
              water.normals.strength,
            ),
          },
          uGlint: {
            value: new THREE.Vector4(
              ...water.glint.direction,
              water.glint.strength,
            ),
          },
          uAbsorb: { value: new THREE.Vector2(water.depth, water.absorption) },
          uGlintShape: {
            value: new THREE.Vector4(
              water.glint.sharpPower,
              water.glint.sharpStrength,
              water.glint.softPower,
              water.glint.softStrength,
            ),
          },
          uRefractionMap: { value: this.refraction.renderTarget.texture },
          uRefraction: { value: water.refraction.bend },
          uWaves: {
            value: water.waves.list.map((wave) => new THREE.Vector4(...wave)),
          },
          uWaveTime: this.waveTime,
        }),
      ],
      [
        'veil',
        surface(
          shieldFragment,
          {
            uColor: { value: new THREE.Color(shield.color) },
            uEdge: { value: new THREE.Color(shield.hot) },
            uGridScale: { value: shield.gridScale },
            uScrollSpeed: { value: shield.scrollSpeed },
            uStrength: { value: shield.strength },
            uBottom: { value: 0 },
            uHeight: { value: 1 },
            uHitLife: { value: shield.hitLife },
            uRippleSpeed: { value: shield.rippleSpeed },
            uHits: { value: this.shieldHits },
            uBreak: { value: 0 },
          },
          true,
          THREE.FrontSide,
        ),
      ],
      [
        'portal',
        surface(portalFragment, {
          uBlob: { value: this.theme.clone() },
          uBase: { value: this.theme.clone().multiplyScalar(portal.base) },
          uRim: { value: this.theme.clone().multiplyScalar(portal.rim) },
        }),
      ],
      [
        'landing',
        surface(landingFragment, {
          uColor: { value: new THREE.Color(landing.color) },
        }),
      ],
      [
        'screen',
        surface(
          screenFragment,
          {
            uColor: { value: new THREE.Color(screen.color) },
            uText: { value: null },
            uTextOn: { value: 0 },
          },
          false,
          THREE.DoubleSide,
        ),
      ],
    ]);
    const pool = surfaces.get('water');
    if (pool) {
      pool.vertexShader = waves + waterVertex;
      pool.defines = { WAVE_COUNT: water.waves.list.length };
    }
    const veil = surfaces.get('veil');
    if (veil) veil.defines = { HIT_SLOTS: shield.hitSlots };
    return surfaces;
  }

  private setShafts(model: GLTF): void {
    const { whiten, opacity, floor, list } = SHRINE_EFFECTS.shafts;
    const cones = meshesOf(model).sort((a, b) => a.name.localeCompare(b.name));
    if (cones.length !== list.length)
      throw new Error('The light-shaft model needs one cone per shaft');
    const parts = cones.map((source, index) => {
      const cone = source.geometry.clone();
      const seed =
        SHRINE_EFFECTS.shafts.seedStart +
        index * SHRINE_EFFECTS.shafts.seedStep;
      const vertexCount = cone.getAttribute('position').count;
      cone.setAttribute(
        'aSeed',
        new THREE.BufferAttribute(new Float32Array(vertexCount).fill(seed), 1),
      );
      return cone;
    });
    const geometry = this.keep(mergeGeometries(parts));
    for (const part of parts) part.dispose();
    const material = this.own(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: this.time,
          uOpacity: { value: opacity },
          uFloor: { value: floor },
          uColor: {
            value: this.theme.clone().lerp(new THREE.Color(0xffffff), whiten),
          },
        },
        vertexShader: shaftVertex,
        fragmentShader: shaftFragment,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = SHRINE_RENDER_ORDER.glow;
    mesh.frustumCulled = false;
    this.group.add(mesh);
  }

  private add(mesh: THREE.InstancedMesh | THREE.Points): void {
    this.meshes.push(mesh);
    this.group.add(mesh);
  }

  private own(material: THREE.ShaderMaterial): THREE.ShaderMaterial {
    this.owned.push(material);
    return material;
  }

  private keep<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }
}
