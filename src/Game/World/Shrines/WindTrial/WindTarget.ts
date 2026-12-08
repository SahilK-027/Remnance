import * as THREE from 'three';
import { WIND_TRIAL } from '../../../../Config/windTrial';
import type { Huntable, HuntHit } from '../../../../Types/archery';
import type { HitEffect } from '../../../../Types/blood';
import EventEmitter from '../../../Core/EventEmitter';

export interface WindTargetEvents {
  struck: number; // points, 0 for the rim
}

export default class WindTarget implements Huntable {
  private static readonly FACE_SEGMENTS = 64;
  private static readonly HIT_REACH = 1 + WIND_TRIAL.target.rim; // of the radius, rim included
  private static readonly AIM_REACH = 4.5; // radii around the face the crosshair still takes its plane
  private static readonly HUNG = 0.05; // m above its rest the face starts taking arrows

  private readonly face: THREE.Mesh;
  private readonly rim: THREE.Mesh;
  private readonly faceMaterial: THREE.ShaderMaterial;
  private readonly rimMaterial: THREE.MeshStandardMaterial;
  private readonly hits: THREE.Vector4[]; // face x, face y, time, points
  private readonly centre: THREE.Vector3;
  private readonly normal: THREE.Vector3;
  private readonly offset: THREE.Vector3;
  private readonly base: THREE.Vector3; // hall-local rest position
  private readonly struckPoint: THREE.Vector3; // world, the latest ray that met the face
  private drop: number; // m the face hangs above its rest, riding its chain
  private hitSlot: number;
  private generation: number; // bumps when the face is replaced, stuck arrows let go
  private elapsed: number;
  private radius: number;

  public readonly group: THREE.Group;
  public readonly events: EventEmitter<WindTargetEvents>;
  public readonly hitEffect: HitEffect;
  public readonly seatAtHitPoint: boolean;
  public readonly arrowSeatDepth: number | null;

  public constructor(parent: THREE.Object3D) {
    const { colors, rim, hitSlots } = WIND_TRIAL.target;
    this.hits = Array.from(
      { length: hitSlots },
      () => new THREE.Vector4(0, 0, -100, 0),
    );
    this.faceMaterial = WindTarget.createFaceMaterial(this.hits);
    this.rimMaterial = new THREE.MeshStandardMaterial({
      color: colors.rim,
      metalness: 0.8,
      roughness: 0.35,
    });
    this.face = new THREE.Mesh(
      new THREE.CircleGeometry(1, WindTarget.FACE_SEGMENTS),
      this.faceMaterial,
    );
    this.rim = new THREE.Mesh(
      new THREE.TorusGeometry(
        1 + rim / 2,
        rim / 2,
        12,
        WindTarget.FACE_SEGMENTS,
      ),
      this.rimMaterial,
    );
    this.rim.castShadow = true;
    this.group = new THREE.Group();
    this.group.add(this.face, this.rim);
    this.group.visible = false;
    parent.add(this.group);
    this.centre = new THREE.Vector3();
    this.normal = new THREE.Vector3();
    this.offset = new THREE.Vector3();
    this.base = new THREE.Vector3();
    this.struckPoint = new THREE.Vector3();
    this.drop = 0;
    this.hitSlot = 0;
    this.generation = 0;
    this.elapsed = 0;
    this.radius = 1;
    this.events = new EventEmitter();
    this.hitEffect = 'none';
    this.seatAtHitPoint = true;
    this.arrowSeatDepth = null;
  }

  public get isHung(): boolean {
    return this.group.visible && this.drop < WindTarget.HUNG;
  }

  public get position(): THREE.Vector3 {
    return this.base;
  }

  public get struckAt(): THREE.Vector3 {
    return this.struckPoint;
  }

  public get faceCentre(): THREE.Vector3 {
    return this.centre;
  }

  public place(
    position: THREE.Vector3,
    radius: number,
    facing: THREE.Vector3,
  ): void {
    this.base.copy(position);
    this.radius = radius;
    this.group.position.copy(position);
    this.group.scale.setScalar(radius);
    this.group.rotation.set(
      0,
      Math.atan2(facing.x - position.x, facing.z - position.z),
      0,
    );
    this.clearHits();
  }

  public hang(drop: number, isShown: boolean): void {
    this.drop = drop;
    if (!isShown && this.group.visible) this.clearHits();
    this.group.visible = isShown;
  }

  public flare(strength: number): void {
    const pulse = this.faceMaterial.uniforms.uPulse;
    if (pulse) pulse.value = strength;
  }

  public aimDistance(origin: THREE.Vector3, direction: THREE.Vector3): number {
    if (!this.isHung) return -1;
    this.group.getWorldPosition(this.centre);
    this.normal.set(0, 0, 1).applyQuaternion(this.group.quaternion);
    const facing = direction.dot(this.normal);
    if (Math.abs(facing) < 1e-6) return -1;
    const distance =
      this.offset.copy(this.centre).sub(origin).dot(this.normal) / facing;
    if (distance <= 0) return -1;
    this.offset
      .copy(origin)
      .addScaledVector(direction, distance)
      .sub(this.centre);
    const reach = this.radius * WindTarget.AIM_REACH;
    return this.offset.lengthSq() < reach * reach ? distance : -1;
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    if (!this.isHung) return false;
    this.group.getWorldPosition(this.centre);
    this.normal.set(0, 0, 1).applyQuaternion(this.group.quaternion);
    const facing = direction.dot(this.normal);
    if (Math.abs(facing) < 1e-6) return false;
    const distance =
      this.offset.copy(this.centre).sub(origin).dot(this.normal) / facing;
    if (distance < 0 || distance > length) return false;
    hit.point.copy(origin).addScaledVector(direction, distance);
    const reach = this.radius * WindTarget.HIT_REACH;
    if (this.offset.copy(hit.point).sub(this.centre).lengthSq() > reach * reach)
      return false;
    hit.index = this.generation;
    hit.distance = distance;
    this.struckPoint.copy(hit.point);
    return true;
  }

  public kill(index: number): void {
    if (index !== this.generation) return;
    this.face.worldToLocal(this.offset.copy(this.struckPoint));
    const reach = Math.hypot(this.offset.x, this.offset.y);
    const scores = WIND_TRIAL.ringScores;
    const ring = Math.min(scores.length - 1, Math.floor(reach * scores.length));
    const points = reach <= 1 ? (scores[ring] ?? 0) : 0;
    const slot = this.hits[this.hitSlot];
    if (slot) slot.set(this.offset.x, this.offset.y, this.elapsed, points);
    this.hitSlot = (this.hitSlot + 1) % this.hits.length;
    this.flare(points >= 8 ? 0.9 : 0.45);
    this.events.emit('struck', points);
  }

  public getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    if (index !== this.generation || !this.group.visible) return -1;
    this.group.getWorldPosition(position);
    this.group.getWorldQuaternion(quaternion);
    return this.radius;
  }

  public update(delta: number): void {
    this.elapsed += delta;
    const { bob, bobSpeed } = WIND_TRIAL.target;
    const sway = this.isHung ? Math.sin(this.elapsed * bobSpeed) * bob : 0;
    this.group.position.y = this.base.y + this.drop + sway;
    this.group.updateMatrixWorld(true);
    const uniforms = this.faceMaterial.uniforms;
    if (uniforms.uTime) uniforms.uTime.value = this.elapsed;
    if (uniforms.uPulse)
      uniforms.uPulse.value = Math.max(
        0,
        Number(uniforms.uPulse.value) - delta * 1.8,
      );
  }

  public destroy(): void {
    this.group.removeFromParent();
    this.face.geometry.dispose();
    this.rim.geometry.dispose();
    this.faceMaterial.dispose();
    this.rimMaterial.dispose();
    this.events.destroy();
  }

  private clearHits(): void {
    for (const hit of this.hits) hit.set(0, 0, -100, 0);
    this.generation += 1;
  }

  private static createFaceMaterial(
    hits: THREE.Vector4[],
  ): THREE.ShaderMaterial {
    const { colors } = WIND_TRIAL.target;
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uRings: { value: colors.rings.map((color) => new THREE.Color(color)) },
        uHitColor: { value: new THREE.Color(colors.hit) },
        uHits: { value: hits },
        uPulse: { value: 0 },
        uTime: { value: 0 },
      },
      defines: { RINGS: colors.rings.length, HITS: hits.length },
      vertexShader: /* glsl */ `
        varying vec2 vFace;
        void main() {
          vFace = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uRings[RINGS];
        uniform vec3 uHitColor;
        uniform vec4 uHits[HITS];
        uniform float uPulse;
        uniform float uTime;
        varying vec2 vFace;
        void main() {
          float reach = length(vFace);
          float band = reach * float(RINGS);
          int ring = int(min(floor(band), float(RINGS - 1)));
          vec3 color = uRings[0];
          for (int i = 1; i < RINGS; i++) if (i == ring) color = uRings[i];
          float shade = 0.92 + 0.08 * (vFace.y - vFace.x) * 0.5;
          color *= shade;
          float glow = 1.0 + uPulse * 0.6;
          for (int i = 0; i < HITS; i++) {
            float age = uTime - uHits[i].z;
            float spot = smoothstep(0.12, 0.0, distance(vFace, uHits[i].xy));
            color = mix(color, uHitColor, spot * exp(-age * 0.8));
          }
          gl_FragColor = vec4(color * glow, 1.0);
        }
      `,
    });
  }
}
