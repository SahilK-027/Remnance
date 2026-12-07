import * as THREE from 'three';
import { SHRINE_EFFECTS, SHRINE_RENDER_ORDER } from '../../../Config/shrines';
import surfaceNoise from '../../../Shaders/Chunks/surfaceNoise.glsl';
import fumeFragment from '../../../Shaders/Shrine/fume.frag';
import particleVertex from '../../../Shaders/Shrine/particle.vert';
import bubbleFragment from '../../../Shaders/Shrine/poisonBubble.frag';
import bubbleVertex from '../../../Shaders/Shrine/poisonBubble.vert';
import ringFragment from '../../../Shaders/Shrine/poisonRing.frag';
import ringVertex from '../../../Shaders/Shrine/poisonRing.vert';

export default class PoisonEffects {
  private static readonly DOME_SEGMENTS = 14;
  private static readonly DOME_RINGS = 6;

  private readonly time: THREE.IUniform<number>; // s since the hall opened
  private readonly capacity: number; // spots the buffers hold
  private readonly geometries: THREE.BufferGeometry[];
  private readonly materials: THREE.ShaderMaterial[];
  private readonly matrix: THREE.Matrix4;
  private readonly fumes: THREE.Points; // wisps curling up off the surface
  private readonly bubbles: THREE.InstancedMesh; // domes that swell and pop, clustered per spot
  private readonly rings: THREE.InstancedMesh; // flat rings spreading where each bubble popped

  public readonly group: THREE.Group;

  public constructor(capacity: number) {
    const { bubbles } = SHRINE_EFFECTS.poisonSurface;
    this.time = { value: 0 };
    this.capacity = capacity;
    this.geometries = [];
    this.materials = [];
    this.matrix = new THREE.Matrix4();
    this.group = new THREE.Group();
    this.fumes = this.createFumes();
    const count = capacity * bubbles.perSpot;
    const seeds = this.bubbleSeeds(count);
    const rim = { value: new THREE.Color(bubbles.rim) };
    const dome = this.keep(
      new THREE.SphereGeometry(
        1,
        PoisonEffects.DOME_SEGMENTS,
        PoisonEffects.DOME_RINGS,
        0,
        Math.PI * 2,
        0,
        Math.PI / 2,
      ),
    );
    dome.setAttribute('aSeed', seeds);
    this.bubbles = this.instanced(dome, count, {
      uniforms: {
        uTime: this.time,
        uColor: { value: new THREE.Color(bubbles.color) },
        uRim: rim,
      },
      vertexShader: bubbleVertex,
      fragmentShader: bubbleFragment,
    });
    const ring = this.keep(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
    ring.setAttribute('aSeed', seeds);
    this.rings = this.instanced(ring, count, {
      uniforms: { uTime: this.time, uRim: rim },
      vertexShader: ringVertex,
      fragmentShader: ringFragment,
    });
  }

  public setSpots(spots: readonly THREE.Vector3[]): void {
    const { fumes, bubbles } = SHRINE_EFFECTS.poisonSurface;
    const count = Math.min(spots.length, this.capacity);
    const position = this.fumes.geometry.getAttribute('position');
    for (let i = 0; i < count; i++) {
      const spot = spots[i];
      if (!spot) continue;
      for (let j = 0; j < fumes.perFlame; j++)
        position.setXYZ(
          i * fumes.perFlame + j,
          spot.x + (Math.random() - 0.5) * fumes.spread,
          spot.y + fumes.start,
          spot.z + (Math.random() - 0.5) * fumes.spread,
        );
      for (let j = 0; j < bubbles.perSpot; j++) {
        const angle = Math.random() * Math.PI * 2;
        const reach = Math.sqrt(Math.random()) * bubbles.spread;
        this.matrix.makeTranslation(
          spot.x + Math.cos(angle) * reach,
          spot.y + bubbles.lift,
          spot.z + Math.sin(angle) * reach,
        );
        this.bubbles.setMatrixAt(i * bubbles.perSpot + j, this.matrix);
        this.rings.setMatrixAt(i * bubbles.perSpot + j, this.matrix);
      }
    }
    position.needsUpdate = true;
    this.fumes.geometry.setDrawRange(0, count * fumes.perFlame);
    for (const mesh of [this.bubbles, this.rings]) {
      mesh.count = count * bubbles.perSpot;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public update(delta: number): void {
    this.time.value += delta;
  }

  public destroy(): void {
    this.group.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.bubbles.dispose();
    this.rings.dispose();
  }

  private createFumes(): THREE.Points {
    const { fumes } = SHRINE_EFFECTS.poisonSurface;
    const count = this.capacity * fumes.perFlame;
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      seeds[i * 3] = Math.random();
      seeds[i * 3 + 1] = fumes.speed.min + Math.random() * fumes.speed.span;
      seeds[i * 3 + 2] = Math.random() * Math.PI * 2;
    }
    const geometry = this.keep(new THREE.BufferGeometry());
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(count * 3), 3),
    );
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    geometry.setDrawRange(0, 0);
    const material = this.own(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: this.time,
          uRise: { value: fumes.rise },
          uDrift: { value: fumes.drift },
          uSize: { value: new THREE.Vector2(...fumes.size) },
          uColor: { value: new THREE.Color(fumes.color) },
          uStrength: { value: fumes.strength },
        },
        vertexShader: particleVertex,
        fragmentShader: `${surfaceNoise}\n${fumeFragment}`,
        transparent: true,
        depthWrite: false,
      }),
    );
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = SHRINE_RENDER_ORDER.particles;
    this.group.add(points);
    return points;
  }

  private bubbleSeeds(count: number): THREE.InstancedBufferAttribute {
    const { size, rate } = SHRINE_EFFECTS.poisonSurface.bubbles;
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      seeds[i * 3] = Math.random();
      seeds[i * 3 + 1] = rate.min + Math.random() * rate.span;
      seeds[i * 3 + 2] = size.min + Math.random() ** 2 * size.span;
    }
    return new THREE.InstancedBufferAttribute(seeds, 3);
  }

  private instanced(
    geometry: THREE.BufferGeometry,
    count: number,
    shader: THREE.ShaderMaterialParameters,
  ): THREE.InstancedMesh {
    const material = this.own(
      new THREE.ShaderMaterial({
        ...shader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = SHRINE_RENDER_ORDER.particles;
    this.group.add(mesh);
    return mesh;
  }

  private own(material: THREE.ShaderMaterial): THREE.ShaderMaterial {
    this.materials.push(material);
    return material;
  }

  private keep<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }
}
