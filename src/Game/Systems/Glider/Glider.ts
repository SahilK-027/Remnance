import * as THREE from 'three';
import { GLIDER } from '../../../Config/glider';
import type { DayPreset } from '../../../Types/dayNight';
import type { GliderParams, GliderSetup } from '../../../Types/glider';
import type Input from '../../Core/Input';
import type Player from '../../Entities/Player/Player';
import GliderCloth from './GliderCloth';
import GliderTrail from './GliderTrail';

export default class Glider {
  private static readonly OVERSHOOT = 1.70158; // ease-out-back strength, the span whips about 10 % past full
  private static readonly FOLDED_BODY = 0.35; // chord and height share of the folded bundle
  private static readonly BODY_LEAD = 1.4; // chord and height open this much faster than the span
  private static readonly OPEN_DROP = 0.25; // below the grip where the canopy starts opening
  private static readonly STOW_DROP = 0.15; // distance the folding canopy dips
  private static readonly MIN_SCALE = 0.001;
  private static readonly TRAIL_OPEN = 0.6; // canopy progress before the wingtips trail

  private readonly input: Input;
  private readonly player: Player;
  private readonly camera: THREE.Camera;
  private readonly canopy: THREE.Object3D;
  private readonly hands: readonly [THREE.Object3D, THREE.Object3D];
  private readonly fallVelocity: THREE.Vector3; // speed when the canopy took over
  private readonly target: THREE.Vector3;
  private readonly velocity: { x: number; y: number; z: number };
  private readonly grip: THREE.Vector3;
  private readonly otherHand: THREE.Vector3;
  private yaw: number;
  private blendProgress: number;
  private canopyProgress: number; // 0 folded, 1 open
  private roll: number;
  private pitch: number;
  private launching: boolean;
  private launchTime: number;
  private flightTime: number; // time since the canopy took over
  private raiseHeight: number; // distance the current updraft lifts in all
  private raiseTime: number;
  private landArmed: boolean;
  private blockedTime: number;
  private avoidTime: number;
  private stuckTime: number;
  private avoidDirection: number; // 1 left, -1 right
  private cooldown: number;
  private cooldownTotal: number;

  public readonly params: GliderParams;
  public readonly rig: THREE.Object3D; // follows the hands, carries bank and pitch
  public readonly cloth: GliderCloth;
  public readonly trail: GliderTrail;
  public isGliding: boolean;

  public constructor(setup: GliderSetup) {
    this.input = setup.input;
    this.player = setup.player;
    this.camera = setup.camera;
    this.params = Glider.defaultParams();
    this.rig = new THREE.Object3D();
    this.canopy = setup.model.scene;
    this.hands = [
      setup.player.bone(GLIDER.handBones[0]),
      setup.player.bone(GLIDER.handBones[1]),
    ];
    this.fallVelocity = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.velocity = { x: 0, y: 0, z: 0 };
    this.grip = new THREE.Vector3();
    this.otherHand = new THREE.Vector3();
    this.yaw = 0;
    this.blendProgress = 1;
    this.canopyProgress = 0;
    this.roll = 0;
    this.pitch = 0;
    this.launching = false;
    this.launchTime = 0;
    this.flightTime = 0;
    this.raiseHeight = 0;
    this.raiseTime = 0;
    this.landArmed = false;
    this.blockedTime = 0;
    this.avoidTime = 0;
    this.stuckTime = 0;
    this.avoidDirection = 1;
    this.cooldown = 0;
    this.cooldownTotal = 0;
    this.isGliding = false;

    this.setRig();
    this.cloth = new GliderCloth(this.canopy);
    this.trail = new GliderTrail({ scene: setup.scene, rig: this.rig });
  }

  public get isGateOpen(): boolean {
    const player = this.player;
    return !this.isGliding && !player.isCarried && !player.isSwimming;
  }

  public get canDeploy(): boolean {
    return this.isGateOpen && this.cooldown <= 0;
  }

  public get cooldownLeft(): number {
    return this.cooldown;
  }

  public get cooldownShare(): number {
    return this.cooldownTotal > 0 ? this.cooldown / this.cooldownTotal : 0;
  }

  public toggle(): void {
    if (this.isGliding) this.stow();
    else if (this.canDeploy) this.deploy();
  }

  public stow(): void {
    if (!this.isGliding) return;

    this.isGliding = false;
    this.launching = false;
    this.cooldown = Math.min(
      GLIDER.cooldownTime,
      this.flightTime * GLIDER.cooldownRatio,
    );
    this.cooldownTotal = this.cooldown;
    this.player.rigidBody.body.setGravityScale(1, true);
    this.player.stopGliding();
    this.rig.rotation.set(...GLIDER.attach.rotation);
  }

  public raise(height: number): void {
    if (!this.isGliding) return;
    this.raiseHeight = this.raiseLeft + height;
    this.raiseTime = 0;
  }

  public repack(): void {
    this.cooldown = 0;
  }

  public resetParams(): void {
    Object.assign(this.params, Glider.defaultParams());
  }

  public update(delta: number, preset: DayPreset, wetness: number): void {
    if (this.isGliding) {
      this.fly(delta);
      this.followHands();
    } else if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - delta);
    }

    this.updateCanopy(delta);

    const emitting =
      this.isGliding &&
      !this.launching &&
      this.canopyProgress > Glider.TRAIL_OPEN;
    let speed = 0;
    if (this.canopyProgress > 0) {
      const velocity = this.player.rigidBody.body.linvel();
      speed = Math.hypot(velocity.x, velocity.z);
      this.cloth.update(delta, Math.hypot(speed, velocity.y));
    }
    this.trail.update(
      delta,
      emitting,
      speed,
      this.camera.position,
      preset,
      wetness,
    );
  }

  public destroy(): void {
    if (this.isGliding) this.stow();
    this.trail.destroy();
    this.rig.removeFromParent();
  }

  private get raiseLeft(): number {
    const share = Math.min(1, this.raiseTime / GLIDER.raiseTime);
    return this.raiseHeight * (0.5 + 0.5 * Math.cos(share * Math.PI));
  }

  private riseSpeed(delta: number): number {
    if (this.raiseHeight <= 0) return 0;
    const share = this.raiseTime / GLIDER.raiseTime;
    if (share >= 1) {
      this.raiseHeight = 0;
      return 0;
    }
    this.raiseTime += delta;
    return (
      ((this.raiseHeight * Math.PI) / (2 * GLIDER.raiseTime)) *
      Math.sin(share * Math.PI)
    );
  }

  private deploy(): void {
    const player = this.player;
    const body = player.rigidBody.body;

    this.isGliding = true;
    this.roll = 0;
    this.pitch = 0;
    this.flightTime = 0;
    this.raiseHeight = 0;
    this.raiseTime = 0;
    this.landArmed =
      player.feetClearance > GLIDER.landClearance + GLIDER.landArmMargin;
    this.blockedTime = 0;
    this.avoidTime = 0;
    this.stuckTime = 0;

    const view = this.camera.getWorldDirection(this.target);
    this.yaw = Math.atan2(view.x, view.z);

    if (player.isGrounded) {
      this.launching = true;
      this.launchTime = 0;
      this.blendProgress = 1;
      this.velocity.x = Math.sin(this.yaw) * GLIDER.launchForwardVelocity;
      this.velocity.y = this.params.launchUpVelocity;
      this.velocity.z = Math.cos(this.yaw) * GLIDER.launchForwardVelocity;
      body.setLinvel(this.velocity, true);
    } else {
      this.launching = false;
      this.blendProgress = 0;
      const velocity = body.linvel();
      this.fallVelocity.set(velocity.x, velocity.y, velocity.z);
      body.setGravityScale(0, true);
    }

    player.startGliding(this.yaw);
    this.rig.visible = true;
  }

  private fly(delta: number): void {
    const body = this.player.rigidBody.body;

    if (this.launching) {
      this.launchTime += delta;
      const velocity = body.linvel();
      if (velocity.y > 0 && this.launchTime < GLIDER.launchMaxTime) return;
      this.launching = false;
      this.fallVelocity.set(velocity.x, velocity.y, velocity.z);
      this.blendProgress = 0;
      body.setGravityScale(0, true);
    }

    if (this.player.isSwimming) {
      this.stow();
      return;
    }

    this.flightTime += delta;
    const clearance = this.player.feetClearance;
    if (clearance > GLIDER.landClearance + GLIDER.landArmMargin) {
      this.landArmed = true;
    }
    if (
      this.stuckTime > GLIDER.stuckTime ||
      clearance <= GLIDER.touchdownClearance ||
      (clearance <= GLIDER.landClearance &&
        (this.landArmed || this.flightTime > GLIDER.landArmTime))
    ) {
      this.stow();
      return;
    }

    const params = this.params;
    const turn =
      Number(this.input.isHeld('left')) - Number(this.input.isHeld('right'));
    const dive = Number(this.input.isHeld('forward'));
    const flare = Number(this.input.isHeld('backward'));
    this.yaw += turn * params.turnRate * delta;

    let speed = Math.max(
      GLIDER.minSpeed,
      params.forwardSpeed +
        dive * GLIDER.diveSpeedBonus -
        flare * GLIDER.flareSpeedPenalty,
    );
    const { isExhausted } = this.player;
    if (isExhausted) speed *= GLIDER.tired.speed;
    speed = this.avoidWalls(delta, turn, speed);
    const sink = Math.max(
      GLIDER.minSink,
      params.sinkRate *
        this.player.buffs.scale('soar') *
        (isExhausted ? GLIDER.tired.sink : 1) +
        dive * GLIDER.diveSinkBonus -
        flare * GLIDER.flareSinkReduction,
    );
    const rise = this.riseSpeed(delta);
    this.target.set(
      Math.sin(this.yaw) * speed,
      rise - sink,
      Math.cos(this.yaw) * speed,
    );

    if (this.blendProgress < 1) {
      this.blendProgress = Math.min(
        1,
        this.blendProgress + delta / GLIDER.deployBlendTime,
      );
      const eased = THREE.MathUtils.smoothstep(this.blendProgress, 0, 1);
      this.velocity.x = THREE.MathUtils.lerp(
        this.fallVelocity.x,
        this.target.x,
        eased,
      );
      this.velocity.y = THREE.MathUtils.lerp(
        this.fallVelocity.y,
        this.target.y,
        eased,
      );
      this.velocity.z = THREE.MathUtils.lerp(
        this.fallVelocity.z,
        this.target.z,
        eased,
      );
    } else {
      const velocity = body.linvel();
      const share = Math.min(1, GLIDER.controlLerp * delta);
      this.velocity.x = velocity.x + (this.target.x - velocity.x) * share;
      this.velocity.y = velocity.y + (this.target.y - velocity.y) * share;
      this.velocity.z = velocity.z + (this.target.z - velocity.z) * share;
    }
    body.setLinvel(this.velocity, true);
    this.player.steerGlide(this.yaw);

    const settle = Math.min(1, GLIDER.bankLerp * delta);
    this.roll += (-turn * params.bankAngle - this.roll) * settle;
    this.pitch += ((dive - flare) * GLIDER.pitchAngle - this.pitch) * settle;
    const [pitchRest, , rollRest] = GLIDER.attach.rotation;
    const playerRoll = this.roll * GLIDER.playerBankFactor;
    this.rig.rotation.z = rollRest + this.roll - playerRoll;
    this.rig.rotation.x = pitchRest + this.pitch;
    this.player.bankGlide(playerRoll);
  }

  private avoidWalls(delta: number, turn: number, speed: number): number {
    if (this.blendProgress >= 1) {
      const velocity = this.player.rigidBody.body.linvel();
      if (
        Math.hypot(velocity.x, velocity.z) <
        speed * GLIDER.blockedSpeedShare
      ) {
        this.blockedTime += delta;
        this.stuckTime += delta;
      } else {
        this.blockedTime = Math.max(0, this.blockedTime - delta * 2);
        this.stuckTime = 0;
      }
      if (this.blockedTime > GLIDER.blockedTime && this.avoidTime <= 0) {
        this.avoidTime = GLIDER.avoidTime;
        this.blockedTime = 0;
        if (turn !== 0) this.avoidDirection = turn;
      }
    }
    if (this.avoidTime <= 0) return speed;
    this.avoidTime -= delta;
    this.yaw += this.avoidDirection * GLIDER.avoidTurnRate * delta;
    return speed * GLIDER.avoidSpeedShare;
  }

  private followHands(): void {
    const [left, right] = this.hands;
    left.getWorldPosition(this.grip);
    right.getWorldPosition(this.otherHand);
    this.grip.add(this.otherHand).multiplyScalar(0.5);
    this.player.root.worldToLocal(this.grip);
    const [x, y, z] = this.params.attachPosition;
    this.rig.position.set(this.grip.x + x, this.grip.y + y, this.grip.z + z);
  }

  private updateCanopy(delta: number): void {
    const target = this.isGliding ? 1 : 0;
    const scale = this.params.attachScale;
    if (this.canopyProgress === target) {
      if (this.isGliding) this.rig.scale.setScalar(scale);
      return;
    }

    const minimum = Glider.MIN_SCALE;
    if (this.isGliding) {
      this.canopyProgress = Math.min(
        1,
        this.canopyProgress + delta / GLIDER.canopyOpenTime,
      );
      const progress = this.canopyProgress;
      const overshoot = Glider.OVERSHOOT;
      const late = progress - 1;
      const span =
        1 + (overshoot + 1) * late * late * late + overshoot * late * late;
      const lead = Math.min(1, progress * Glider.BODY_LEAD);
      const body =
        Glider.FOLDED_BODY +
        (1 - Glider.FOLDED_BODY) * THREE.MathUtils.smoothstep(lead, 0, 1);
      this.rig.scale.set(
        Math.max(minimum, span * scale),
        Math.max(minimum, body * scale),
        Math.max(minimum, body * scale),
      );
      const rise = 1 - (1 - progress) ** 3;
      this.canopy.position.y = -Glider.OPEN_DROP * (1 - rise);
      return;
    }

    this.canopyProgress = Math.max(
      0,
      this.canopyProgress - delta / GLIDER.canopyStowTime,
    );
    const progress = this.canopyProgress;
    this.rig.scale.set(
      Math.max(minimum, progress ** 3 * scale),
      Math.max(minimum, progress ** 2 * scale),
      Math.max(minimum, Math.sqrt(progress) * scale),
    );
    this.canopy.position.y = -Glider.STOW_DROP * (1 - progress);
    if (progress === 0) {
      this.rig.visible = false;
      this.canopy.position.y = 0;
    }
  }

  private setRig(): void {
    this.canopy.rotation.y = GLIDER.modelYawOffset;
    this.canopy.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    this.player.fade.cover(this.canopy);
    this.rig.add(this.canopy);
    this.rig.position.set(...GLIDER.attach.position);
    this.rig.rotation.set(...GLIDER.attach.rotation);
    this.rig.scale.setScalar(Glider.MIN_SCALE);
    this.rig.visible = false;
    this.player.root.add(this.rig);
  }

  private static defaultParams(): GliderParams {
    const [x, y, z] = GLIDER.attach.position;
    return {
      forwardSpeed: GLIDER.forwardSpeed,
      sinkRate: GLIDER.sinkRate,
      turnRate: GLIDER.turnRate,
      bankAngle: GLIDER.bankAngle,
      launchUpVelocity: GLIDER.launchUpVelocity,
      attachPosition: [x, y, z],
      attachScale: GLIDER.attach.scale,
    };
  }
}
