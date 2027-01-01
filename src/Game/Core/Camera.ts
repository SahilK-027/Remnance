import * as THREE from 'three';
import { ARCHERY } from '../../Config/archery';
import { CAMERA } from '../../Config/camera';
import { SCOPE } from '../../Config/scope';
import { WATER } from '../../Config/water';
import type { RayHit } from '../../Types/physics';
import type { CameraSave } from '../../Types/save';
import type { LookSave } from '../../Types/systemMenu';
import { frameShare } from '../Utils/smoothing';
import type HeightField from '../World/Terrain/HeightField';
import Physics from './Physics/Physics';
import type Pointer from './Pointer';
import RoomView from './RoomView';

export default class Camera {
  private static readonly WHEEL_STEP = 100; // px
  private static readonly ZOOM_PER_NOTCH = 0.95;
  private static readonly ORBIT_BELOW = 0.01; // share of the aim view under which the orbit has the camera
  private static readonly FOV_EPSILON = 0.001; // deg

  private readonly pointer: Pointer;
  private readonly target: THREE.Vector3;
  private readonly idealTarget: THREE.Vector3;
  private readonly offset: THREE.Spherical;
  private pendingAzimuth: number;
  private pendingPolar: number;
  private readonly aimForward: THREE.Vector3;
  private readonly aimRight: THREE.Vector3;
  private readonly aimPivot: THREE.Vector3;
  private readonly aimPose: THREE.Vector3;
  private readonly aimLook: THREE.Vector3;
  private readonly viewDirection: THREE.Vector3;
  private readonly blockDirection: THREE.Vector3;
  private readonly upLook: THREE.Vector3;
  private readonly floorHit: RayHit;
  private readonly roomView: RoomView;
  private floorY: number | null; // surface under her, eased, null unless looking up
  private viewportHeight: number; // px
  private hasTarget: boolean;
  private aimTarget: number; // 1 while aiming, else 0
  private aimAmount: number; // eases toward aimTarget, 0 orbit to 1 over the shoulder
  private isInScope: boolean;
  private scopeZoom: number;
  private orbitPolar: number;
  private readonly shotPose: THREE.Vector3;
  private readonly shotLook: THREE.Vector3;
  private readonly shotAim: THREE.Vector3;
  private isShotHeld: boolean;
  private shotShare: number; // 1 in a talk shot, eases to 0 on the way back to the orbit

  public look: LookSave;
  public readonly instance: THREE.PerspectiveCamera;

  public constructor(pointer: Pointer, look: LookSave) {
    const lift = CAMERA.startHeight - CAMERA.lookAtHeight;
    this.pointer = pointer;
    this.look = look;
    this.target = new THREE.Vector3();
    this.idealTarget = new THREE.Vector3();
    this.offset = new THREE.Spherical(
      Math.hypot(CAMERA.startDistance, lift),
      Math.atan2(CAMERA.startDistance, lift),
      Math.PI,
    );
    this.pendingAzimuth = 0;
    this.pendingPolar = 0;
    this.aimForward = new THREE.Vector3();
    this.aimRight = new THREE.Vector3();
    this.aimPivot = new THREE.Vector3();
    this.aimPose = new THREE.Vector3();
    this.aimLook = new THREE.Vector3();
    this.viewDirection = new THREE.Vector3();
    this.blockDirection = new THREE.Vector3();
    this.upLook = new THREE.Vector3();
    this.floorHit = Physics.createRayHit();
    this.roomView = new RoomView();
    this.floorY = null;
    this.viewportHeight = 1;
    this.hasTarget = false;
    this.aimTarget = 0;
    this.aimAmount = 0;
    this.isInScope = false;
    this.scopeZoom = SCOPE.zoom.start;
    this.orbitPolar = this.offset.phi;
    this.shotPose = new THREE.Vector3();
    this.shotLook = new THREE.Vector3();
    this.shotAim = new THREE.Vector3();
    this.isShotHeld = false;
    this.shotShare = 0;
    this.instance = new THREE.PerspectiveCamera(
      CAMERA.fov,
      1,
      CAMERA.near,
      CAMERA.far,
    );
  }

  public get yaw(): number {
    return this.offset.theta + Math.PI;
  }

  public get pitch(): number {
    const direction = this.instance.getWorldDirection(this.viewDirection);
    return Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
  }

  public get orientation(): CameraSave {
    const { theta, phi, radius } = this.offset;
    const polar = this.isInScope ? this.orbitPolar : phi;
    return { azimuth: theta, polar, distance: radius };
  }

  public restore(orientation: CameraSave): void {
    const { minPolar, lookUp, minDistance, maxDistance } = CAMERA;
    this.offset.set(
      THREE.MathUtils.clamp(orientation.distance, minDistance, maxDistance),
      THREE.MathUtils.clamp(orientation.polar, minPolar, lookUp.from),
      orientation.azimuth,
    );
    this.pendingAzimuth = 0;
    this.pendingPolar = 0;
  }

  public snap(): void {
    this.hasTarget = false;
    this.floorY = null;
    this.roomView.snap();
  }

  public setAiming(aiming: boolean): void {
    this.aimTarget = aiming ? 1 : 0;
  }

  public setScoped(isScoped: boolean, zoom: number): void {
    this.scopeZoom = zoom;
    if (isScoped === this.isInScope) return;
    this.isInScope = isScoped;
    this.pendingAzimuth = 0;
    this.pendingPolar = 0;
    if (isScoped) {
      this.orbitPolar = this.offset.phi;
      this.offset.phi = Math.PI / 2;
    } else {
      this.offset.phi = this.orbitPolar;
      this.snap();
    }
  }

  public holdShot(pose: THREE.Vector3, look: THREE.Vector3): void {
    this.shotPose.copy(pose);
    this.shotLook.copy(look);
    this.isShotHeld = true;
    this.shotShare = 1;
  }

  public releaseShot(isCut: boolean): void {
    this.isShotHeld = false;
    if (isCut) this.shotShare = 0;
  }

  public setFovBoost(boost: number): void {
    const fov = this.isInScope ? this.scopeFov : CAMERA.fov + boost;
    if (Math.abs(this.instance.fov - fov) <= Camera.FOV_EPSILON) return;
    this.instance.fov = fov;
    this.instance.updateProjectionMatrix();
  }

  public update(
    delta: number,
    focus: THREE.Vector3,
    heightField: HeightField | null,
    physics: Physics | null,
  ): void {
    if (this.isInScope) {
      this.lookFromEyes(delta, focus);
      return;
    }
    this.idealTarget.set(focus.x, focus.y + CAMERA.lookAtHeight, focus.z);
    if (this.hasTarget) {
      this.target.lerp(
        this.idealTarget,
        frameShare(CAMERA.followSmoothness, delta),
      );
    } else {
      this.target.copy(this.idealTarget);
      this.hasTarget = true;
    }

    this.aimAmount +=
      (this.aimTarget - this.aimAmount) *
      (1 - Math.exp(-ARCHERY.aimCamera.blendSpeed * delta));
    if (!this.isShotHeld) {
      this.orbit(delta);
      this.zoom();
    }
    this.clampDistance();

    this.instance.position.setFromSpherical(this.offset).add(this.target);
    const look = this.aimOverShoulder(focus);
    if (physics) {
      this.stayAboveFloor(delta, focus, physics);
      this.keepInView(delta, physics);
    }
    if (heightField) this.liftAboveGround(heightField);
    this.instance.lookAt(this.blendShot(delta, this.lookUp(look)));
    this.instance.updateMatrixWorld();
  }

  public resize(width: number, height: number): void {
    this.viewportHeight = height;
    this.instance.aspect = width / height;
    this.instance.updateProjectionMatrix();
  }

  private get scopeFov(): number {
    const { degToRad, radToDeg } = THREE.MathUtils;
    const slope = Math.tan(degToRad(CAMERA.fov / 2)) / this.scopeZoom;
    return radToDeg(2 * Math.atan(slope));
  }

  private blendShot(delta: number, look: THREE.Vector3): THREE.Vector3 {
    if (this.shotShare <= 0) return look;
    if (!this.isShotHeld)
      this.shotShare = Math.max(0, this.shotShare - delta / CAMERA.shotReturn);
    const share = THREE.MathUtils.smootherstep(this.shotShare, 0, 1);
    this.instance.position.lerp(this.shotPose, share);
    return this.shotAim.copy(look).lerp(this.shotLook, share);
  }

  private lookFromEyes(delta: number, focus: THREE.Vector3): void {
    this.turn(delta, CAMERA.aimOrbitDamping, 1 / this.scopeZoom);
    this.offset.phi = THREE.MathUtils.clamp(
      this.offset.phi,
      SCOPE.minPolar,
      SCOPE.maxPolar,
    );
    const eye = this.target.set(focus.x, focus.y + SCOPE.eyeHeight, focus.z);
    const ahead = this.aimLook.setFromSpherical(this.offset).negate().add(eye);
    this.instance.position.copy(eye);
    this.instance.lookAt(ahead);
    this.instance.updateMatrixWorld();
  }

  private turn(delta: number, damping: number, sensitivity: number): void {
    if (this.pointer.isHeld('left') || this.pointer.isLocked) {
      const speed = CAMERA.rotateSpeed * this.look.sensitivity * sensitivity;
      const radiansPerPixel = (Math.PI * 2 * speed) / this.viewportHeight;
      const upDown = this.look.isInverted ? -1 : 1;
      this.pendingAzimuth -= this.pointer.dragX * radiansPerPixel;
      this.pendingPolar -= this.pointer.dragY * radiansPerPixel * upDown;
    }

    const share = frameShare(damping, delta);
    const azimuthStep = this.pendingAzimuth * share;
    const polarStep = this.pendingPolar * share;
    this.pendingAzimuth -= azimuthStep;
    this.pendingPolar -= polarStep;
    this.offset.theta += azimuthStep;
    this.offset.phi += polarStep;
  }

  private orbit(delta: number): void {
    const { lerp, clamp } = THREE.MathUtils;
    const aim = ARCHERY.aimCamera;
    const amount = this.aimAmount;
    this.turn(
      delta,
      lerp(CAMERA.orbitDamping, CAMERA.aimOrbitDamping, amount),
      1,
    );
    this.offset.phi = clamp(
      this.offset.phi,
      lerp(CAMERA.minPolar, aim.minPolar, amount),
      lerp(CAMERA.maxPolar, aim.maxPolar, amount),
    );
  }

  private clampDistance(): void {
    const { lerp, clamp } = THREE.MathUtils;
    const aim = ARCHERY.aimCamera;
    const amount = this.aimAmount;
    this.offset.radius = clamp(
      this.offset.radius,
      lerp(CAMERA.minDistance, aim.distance - aim.distanceMargin, amount),
      lerp(CAMERA.maxDistance, aim.distance + aim.distanceMargin, amount),
    );
  }

  private aimOverShoulder(focus: THREE.Vector3): THREE.Vector3 {
    const amount = this.aimAmount;
    if (amount <= 0.001) return this.target;

    const aim = ARCHERY.aimCamera;
    const position = this.instance.position;
    const forward = this.aimForward.copy(this.target).sub(position).normalize();
    const right = this.aimRight
      .crossVectors(forward, this.instance.up)
      .normalize();
    const pivot = this.aimPivot.set(focus.x, focus.y + aim.height, focus.z);
    this.aimPose
      .copy(pivot)
      .addScaledVector(forward, -aim.distance)
      .addScaledVector(right, aim.shoulderOffset);
    position.lerp(this.aimPose, amount);
    return this.aimLook
      .copy(pivot)
      .addScaledVector(right, aim.shoulderOffset)
      .sub(this.target)
      .multiplyScalar(amount)
      .add(this.target);
  }

  private zoom(): void {
    const dolly =
      this.pointer.wheel +
      (this.pointer.isHeld('middle') ? this.pointer.dragY : 0);
    if (dolly === 0) return;
    const notches = dolly / Camera.WHEEL_STEP;
    const scale = Camera.ZOOM_PER_NOTCH ** (-notches * CAMERA.zoomSpeed);
    this.offset.radius *= scale;
  }

  private keepInView(delta: number, physics: Physics): void {
    const isOrbiting =
      this.aimAmount <= Camera.ORBIT_BELOW && this.shotShare <= 0;
    const { position } = this.instance;
    if (!isOrbiting) this.roomView.snap();
    else if (this.roomView.place(delta, this.target, position, physics)) return;
    this.pullInFrontOfBlockers(physics);
  }

  private pullInFrontOfBlockers(physics: Physics): void {
    const position = this.instance.position;
    const direction = this.blockDirection.subVectors(position, this.target);
    const distance = direction.length();
    if (distance <= CAMERA.blockMargin) return;
    direction.divideScalar(distance);
    const reach = physics.castCameraBlock(this.target, direction, distance);
    if (reach >= distance) return;
    position
      .copy(this.target)
      .addScaledVector(direction, Math.max(0, reach - CAMERA.blockMargin));
  }

  private get lookUpShare(): number {
    const { from, full } = CAMERA.lookUp;
    const share = THREE.MathUtils.smoothstep(this.offset.phi, from, full);
    return share * (1 - this.aimAmount);
  }

  private lookUp(look: THREE.Vector3): THREE.Vector3 {
    const share = this.lookUpShare;
    if (share <= 0) return look;
    const { position } = this.instance;
    const ahead = this.upLook.setFromSpherical(this.offset).negate();
    return ahead
      .setLength(position.distanceTo(look))
      .add(position)
      .lerp(look, 1 - share);
  }

  private stayAboveFloor(
    delta: number,
    focus: THREE.Vector3,
    physics: Physics,
  ): void {
    const { groundClearance, lookUp } = CAMERA;
    if (this.offset.phi <= lookUp.from) {
      this.floorY = null;
      return;
    }
    const { floorHit } = this;
    physics.castGround(focus, lookUp.floorReach, floorHit, groundClearance);
    const under = floorHit.hit
      ? Math.min(floorHit.point.y, focus.y)
      : focus.y - lookUp.floorReach;
    this.floorY ??= under;
    const ease = under > this.floorY ? lookUp.floorRise : lookUp.floorFall;
    this.floorY += (under - this.floorY) * (1 - Math.exp(-ease * delta));
    const { position } = this.instance;
    const lift = Math.max(0, this.floorY + groundClearance - position.y);
    position.y += lift * (1 - this.aimAmount);
  }

  private liftAboveGround(heightField: HeightField): void {
    const position = this.instance.position;
    const ground = heightField.getHeight(position.x, position.z);
    const floor = Math.max(
      ground + CAMERA.groundClearance,
      WATER.level + CAMERA.waterClearance,
    );
    if (position.y < floor) position.y = floor;
  }
}
