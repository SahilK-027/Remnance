import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import { WOLVES } from '../../../Config/wolves';
import fragmentShader from '../../../Shaders/Wolves/spark.frag';
import vertexShader from '../../../Shaders/Wolves/spark.vert';
import type { KiroWarpPhase } from '../../../Types/kiro';
import type { Wolf } from '../../../Types/wolves';
import ParticlePool from '../../Systems/Archery/ParticlePool';
import { rollRange } from '../../Utils/random';
import type WolfRig from '../Wolves/WolfRig';

export default class KiroWarp {
  private static readonly CUT_BELOW = 0.05; // m under the feet the dissolve line starts
  private static readonly TOP_PAD = 0.1; // m over his head the line ends
  private static readonly ARC_LIFT = 0.6; // m the spark trail rides above the ground
  private static readonly ARC_HEIGHT = { base: 1, perMetre: 0.08, max: 6 }; // m the trail bows up
  private static readonly TRAIL_SPREAD = 0.12; // share of the trail sparks are scattered along
  private static readonly JITTER = 0.25; // m
  private static readonly BODY_RING = 0.35; // m round his spine sparks rise from
  private static readonly BODY_SHARE = 0.4; // of his length sparks spread along

  private readonly pool: ParticlePool;
  private readonly scale: THREE.IUniform<number>; // px per m at 1 m away
  private readonly camera: THREE.PerspectiveCamera;
  private readonly pixelHeight: () => number;
  private readonly from: THREE.Vector3;
  private readonly to: THREE.Vector3;
  private readonly spot: THREE.Vector3;
  private time: number; // s, the pool clock
  private phaseTime: number; // s in this phase
  private rate: number; // sparks per s
  private owed: number; // sparks not yet emitted
  private trailShare: number; // 0 to 1 along the arc

  public phase: KiroWarpPhase | null;
  public toYaw: number;

  public constructor(
    parent: THREE.Object3D,
    camera: THREE.PerspectiveCamera,
    pixelHeight: () => number,
  ) {
    this.camera = camera;
    this.pixelHeight = pixelHeight;
    this.scale = { value: 1 };
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScale: this.scale,
        uSizeEnd: { value: KIRO.warp.sparkSize.to },
        uColor: { value: new THREE.Color(WOLVES.edgeColor) },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.pool = new ParticlePool(parent, KIRO.warp.sparks, material, {});
    this.from = new THREE.Vector3();
    this.to = new THREE.Vector3();
    this.spot = new THREE.Vector3();
    this.time = 0;
    this.phaseTime = 0;
    this.rate = 0;
    this.owed = 0;
    this.trailShare = 0;
    this.phase = null;
    this.toYaw = 0;
  }

  public get isActive(): boolean {
    return this.phase !== null;
  }

  public get target(): Readonly<THREE.Vector3> {
    return this.to;
  }

  public begin(
    rig: WolfRig,
    body: Wolf,
    x: number,
    z: number,
    y: number,
    isSeen: boolean,
  ): boolean {
    this.from.set(body.x, body.y, body.z);
    this.to.set(x, y, z);
    rig.setShadows(false);
    if (!isSeen) return true;
    rig.play('Warp', { loop: false, fade: 0.2 });
    this.enter('glow', 0);
    return false;
  }

  public arrive(rig: WolfRig, body: Wolf): void {
    const uniforms = rig.uniforms;
    if (!rig.play('Appear', { loop: false, fade: 0.05 }))
      rig.play('Idle', { fade: 0.05 });
    uniforms.uCutOn.value = 1;
    uniforms.uCutDirection.value = 1;
    uniforms.uCutY.value = body.y - KiroWarp.CUT_BELOW;
    uniforms.uFlash.value = Math.max(uniforms.uFlash.value, 0.6);
    this.enter('in', KIRO.warp.rates.in);
  }

  public update(delta: number, rig: WolfRig, body: Wolf): boolean {
    const { warp } = KIRO;
    const uniforms = rig.uniforms;
    const { smoothstep } = THREE.MathUtils;
    const top = rig.height + KiroWarp.TOP_PAD;
    let isDue = false;
    this.phaseTime += delta;
    const time = this.phaseTime;
    switch (this.phase) {
      case 'glow':
        uniforms.uFlash.value = Math.min(1, time / warp.glow);
        if (time >= warp.glow) {
          uniforms.uCutOn.value = 1;
          uniforms.uCutDirection.value = -1;
          this.enter('out', warp.rates.out);
        }
        break;
      case 'out':
        uniforms.uCutY.value =
          body.y -
          KiroWarp.CUT_BELOW +
          (top + KiroWarp.CUT_BELOW) * smoothstep(time / warp.out, 0, 1);
        if (time >= warp.out) {
          uniforms.uCutY.value = body.y + top + 1;
          this.enter('trail', warp.rates.trail);
        }
        break;
      case 'trail':
        this.trailShare = smoothstep(time / warp.trail, 0, 1);
        isDue = time >= warp.trail;
        break;
      case 'in':
        uniforms.uCutY.value =
          body.y -
          KiroWarp.CUT_BELOW +
          (top + KiroWarp.CUT_BELOW) * smoothstep(time / warp.in, 0, 1);
        if (time >= warp.in) {
          uniforms.uCutOn.value = 0;
          rig.setShadows(true);
          this.enter('fade', 0);
        }
        break;
      case 'fade':
        uniforms.uFlash.value = Math.max(0, 1 - time / warp.fade);
        if (time >= warp.fade) this.end(rig);
        break;
      case null:
        break;
    }
    return isDue;
  }

  public updateSparks(delta: number, rig: WolfRig, body: Wolf): void {
    this.emit(delta, rig, body);
  }

  public end(rig: WolfRig): void {
    this.phase = null;
    this.rate = 0;
    rig.uniforms.uCutOn.value = 0;
    rig.uniforms.uFlash.value = 0;
    rig.setShadows(true);
  }

  public setWarmUp(on: boolean): void {
    if (on) this.spawn(0, 0, 0, 0, 0, 0);
    this.pool.flush();
    this.pool.setTime(on ? this.time : Number.POSITIVE_INFINITY);
  }

  public destroy(): void {
    this.pool.destroy();
  }

  private enter(phase: KiroWarpPhase, rate: number): void {
    this.phase = phase;
    this.phaseTime = 0;
    this.rate = rate;
  }

  private emit(delta: number, rig: WolfRig, body: Wolf): void {
    this.time += delta;
    this.owed += this.rate * delta;
    let count = Math.floor(this.owed);
    this.owed -= count;
    if (count > 0) {
      const fov = THREE.MathUtils.degToRad(this.camera.fov);
      this.scale.value = this.pixelHeight() / (2 * Math.tan(fov / 2));
    }
    for (; count > 0; count--) {
      if (this.phase === 'trail') this.trailSpark();
      else this.bodySpark(rig, body);
    }
    if (this.rate > 0) this.pool.flush();
    this.pool.setTime(this.time);
  }

  private trailSpark(): void {
    const { from, to, spot } = this;
    const share = THREE.MathUtils.clamp(
      this.trailShare + (Math.random() - 0.5) * KiroWarp.TRAIL_SPREAD,
      0,
      1,
    );
    const arc = KiroWarp.ARC_HEIGHT;
    spot.lerpVectors(from, to, share);
    spot.y +=
      KiroWarp.ARC_LIFT +
      Math.sin(Math.PI * share) *
        Math.min(arc.max, arc.base + from.distanceTo(to) * arc.perMetre);
    const jitter = KiroWarp.JITTER;
    this.spawn(
      spot.x + (Math.random() - 0.5) * jitter,
      spot.y + (Math.random() - 0.5) * jitter,
      spot.z + (Math.random() - 0.5) * jitter,
      (Math.random() - 0.5) * 0.3,
      0.1 + Math.random() * 0.3,
      (Math.random() - 0.5) * 0.3,
    );
  }

  private bodySpark(rig: WolfRig, body: Wolf): void {
    const yaw = body.agent.yaw;
    const along = (Math.random() * 2 - 1) * rig.length * KiroWarp.BODY_SHARE;
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * KiroWarp.BODY_RING;
    const y = THREE.MathUtils.clamp(
      rig.uniforms.uCutY.value,
      body.y + 0.02,
      body.y + rig.height,
    );
    this.spawn(
      body.x + Math.sin(yaw) * along + Math.cos(angle) * radius,
      y + (Math.random() - 0.5) * 0.05,
      body.z + Math.cos(yaw) * along + Math.sin(angle) * radius,
      Math.cos(angle) * 0.15,
      0.5 + Math.random() * 0.7,
      Math.sin(angle) * 0.15,
    );
  }

  private spawn(
    x: number,
    y: number,
    z: number,
    velocityX: number,
    velocityY: number,
    velocityZ: number,
  ): void {
    const pool = this.pool;
    const index = pool.next();
    const at = index * 3;
    const positions = pool.array('position');
    const velocities = pool.array('aVelocity');
    positions[at] = x;
    positions[at + 1] = y;
    positions[at + 2] = z;
    velocities[at] = velocityX;
    velocities[at + 1] = velocityY;
    velocities[at + 2] = velocityZ;
    pool.array('aBirth')[index] = this.time;
    pool.array('aLife')[index] = rollRange(KIRO.warp.sparkLife);
    pool.array('aSize')[index] = KIRO.warp.sparkSize.from;
  }
}
