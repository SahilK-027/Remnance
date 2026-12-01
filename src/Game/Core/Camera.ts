import * as THREE from 'three';
import { CAMERA } from '../../Config/camera';
import { frameShare } from '../Utils/smoothing';
import type HeightField from '../World/Terrain/HeightField';
import type Pointer from './Pointer';

export default class Camera {
  private static readonly WHEEL_STEP = 100; // px
  private static readonly ZOOM_PER_NOTCH = 0.95;
  private static readonly FOV_EPSILON = 0.001; // deg

  private readonly pointer: Pointer;
  private readonly target: THREE.Vector3;
  private readonly idealTarget: THREE.Vector3;
  private readonly offset: THREE.Spherical;
  private pendingAzimuth: number; // rad
  private pendingPolar: number; // rad
  private viewportHeight: number; // px
  private hasTarget: boolean;

  public readonly instance: THREE.PerspectiveCamera;

  public constructor(pointer: Pointer) {
    const lift = CAMERA.startHeight - CAMERA.lookAtHeight;
    this.pointer = pointer;
    this.target = new THREE.Vector3();
    this.idealTarget = new THREE.Vector3();
    this.offset = new THREE.Spherical(
      Math.hypot(CAMERA.startDistance, lift),
      Math.atan2(CAMERA.startDistance, lift),
      Math.PI,
    );
    this.pendingAzimuth = 0;
    this.pendingPolar = 0;
    this.viewportHeight = 1;
    this.hasTarget = false;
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

  public setFovBoost(boost: number): void {
    const fov = CAMERA.fov + boost;
    if (Math.abs(this.instance.fov - fov) <= Camera.FOV_EPSILON) return;
    this.instance.fov = fov;
    this.instance.updateProjectionMatrix();
  }

  public update(
    delta: number,
    focus: THREE.Vector3,
    heightField: HeightField | null,
  ): void {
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

    this.orbit(delta);
    this.zoom();

    this.instance.position.setFromSpherical(this.offset).add(this.target);
    if (heightField) this.liftAboveGround(heightField);
    this.instance.lookAt(this.target);
    this.instance.updateMatrixWorld();
  }

  public resize(width: number, height: number): void {
    this.viewportHeight = height;
    this.instance.aspect = width / height;
    this.instance.updateProjectionMatrix();
  }

  private orbit(delta: number): void {
    if (this.pointer.isHeld('left')) {
      const radiansPerPixel =
        (Math.PI * 2 * CAMERA.rotateSpeed) / this.viewportHeight;
      this.pendingAzimuth -= this.pointer.dragX * radiansPerPixel;
      this.pendingPolar -= this.pointer.dragY * radiansPerPixel;
    }

    const share = frameShare(CAMERA.orbitDamping, delta);
    const azimuthStep = this.pendingAzimuth * share;
    const polarStep = this.pendingPolar * share;
    this.pendingAzimuth -= azimuthStep;
    this.pendingPolar -= polarStep;

    this.offset.theta += azimuthStep;
    this.offset.phi = THREE.MathUtils.clamp(
      this.offset.phi + polarStep,
      CAMERA.minPolar,
      CAMERA.maxPolar,
    );
  }

  private zoom(): void {
    const dolly =
      this.pointer.wheel +
      (this.pointer.isHeld('middle') ? this.pointer.dragY : 0);
    if (dolly === 0) return;
    const notches = dolly / Camera.WHEEL_STEP;
    const scale = Camera.ZOOM_PER_NOTCH ** (-notches * CAMERA.zoomSpeed);
    this.offset.radius = THREE.MathUtils.clamp(
      this.offset.radius * scale,
      CAMERA.minDistance,
      CAMERA.maxDistance,
    );
  }

  private liftAboveGround(heightField: HeightField): void {
    const position = this.instance.position;
    const floor =
      heightField.getHeight(position.x, position.z) + CAMERA.groundClearance;
    if (position.y < floor) position.y = floor;
  }
}
