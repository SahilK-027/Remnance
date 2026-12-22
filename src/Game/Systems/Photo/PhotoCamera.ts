import * as THREE from 'three';
import { CAMERA } from '../../../Config/camera';
import { PHOTO } from '../../../Config/photo';
import type {
  PhotoCameraSetup,
  PhotoLens,
  PhotoLook,
  PhotoSpot,
} from '../../../Types/photo';
import type Input from '../../Core/Input';
import type Physics from '../../Core/Physics/Physics';
import type Pointer from '../../Core/Pointer';
import { frameShare } from '../../Utils/smoothing';

export default class PhotoCamera {
  private static readonly WHEEL_STEP = 100; // px
  private static readonly ZOOM_PER_NOTCH = 0.95;
  private static readonly STILL = 1e-4;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly input: Input;
  private readonly pointer: Pointer;
  private readonly physics: Physics;
  private readonly subject: THREE.Vector3; // Inyo's chest, what the picture turns around and focuses on
  private readonly pan: THREE.Vector3;
  private readonly pivot: THREE.Vector3;
  private readonly offset: THREE.Spherical;
  private readonly startOffset: THREE.Spherical;
  private readonly right: THREE.Vector3;
  private readonly forward: THREE.Vector3;
  private readonly above: THREE.Vector3;
  private readonly direction: THREE.Vector3;
  private spot: PhotoSpot | null; // null while photo mode is closed
  private pendingAzimuth: number;
  private pendingPolar: number;

  public constructor({ camera, input, pointer, physics }: PhotoCameraSetup) {
    this.camera = camera;
    this.input = input;
    this.pointer = pointer;
    this.physics = physics;
    this.subject = new THREE.Vector3();
    this.pan = new THREE.Vector3();
    this.pivot = new THREE.Vector3();
    this.offset = new THREE.Spherical();
    this.startOffset = new THREE.Spherical();
    this.right = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.above = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.spot = null;
    this.pendingAzimuth = 0;
    this.pendingPolar = 0;
  }

  public get lens(): PhotoLens {
    const { camera, spot } = this;
    camera.getWorldDirection(this.forward);
    const { minDistance, subjectReach, echoGap } = PHOTO.camera;
    const away = THREE.MathUtils.smoothstep(
      this.pan.length(),
      subjectReach.near,
      subjectReach.far,
    );
    const focus = this.direction
      .copy(this.subject)
      .addScaledVector(this.pan, away);
    const ground = spot ? PhotoCamera.groundAt(focus, spot, away) : 0;
    const ahead = focus.sub(camera.position).dot(this.forward);
    return {
      focusDistance: Math.max(ahead, minDistance),
      ground: ground - camera.position.y,
      echoStep: echoGap * (this.isHeadingRight ? -1 : 1),
    };
  }

  public open(spot: PhotoSpot): void {
    this.spot = spot;
    this.subject.copy(spot.feet);
    this.subject.y += CAMERA.lookAtHeight;
    this.startOffset.setFromVector3(
      this.direction.subVectors(this.camera.position, this.subject),
    );
    this.reset();
  }

  public reset(): void {
    this.offset.copy(this.startOffset);
    this.pan.set(0, 0, 0);
    this.pendingAzimuth = 0;
    this.pendingPolar = 0;
  }

  public close(): void {
    this.spot = null;
    this.camera.fov = CAMERA.fov;
    this.camera.updateProjectionMatrix();
  }

  public place(look: PhotoLook): void {
    if (!this.spot) return;
    const { camera, offset, pivot, subject } = this;
    const { minDistance, maxDistance, minPolar, maxPolar } = PHOTO.camera;
    offset.radius = THREE.MathUtils.clamp(
      offset.radius,
      minDistance,
      maxDistance,
    );
    offset.phi = THREE.MathUtils.clamp(offset.phi, minPolar, maxPolar);

    pivot.addVectors(subject, this.pan);
    this.stopAtWall(subject, pivot);
    this.liftAboveGround(pivot, this.spot);
    this.pan.subVectors(pivot, subject);

    camera.position.setFromSpherical(offset).add(pivot);
    this.stopAtWall(pivot, camera.position);
    this.liftAboveGround(camera.position, this.spot);
    camera.lookAt(pivot);
    camera.rotateZ(THREE.MathUtils.degToRad(look.tilt));
    camera.fov = PhotoCamera.fovAt(look.zoom);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  public update(delta: number, zoom: number, viewHeight: number): boolean {
    const hasTurned = this.turn(delta, zoom, viewHeight);
    const hasMoved = this.move(delta, zoom);
    const hasSlid = this.slide(viewHeight);
    return this.approach() || hasTurned || hasMoved || hasSlid;
  }

  private get isHeadingRight(): boolean {
    const heading = this.spot?.heading ?? 0;
    this.right.setFromMatrixColumn(this.camera.matrixWorld, 0);
    return (
      Math.sin(heading) * this.right.x + Math.cos(heading) * this.right.z > 0
    );
  }

  private get isSliding(): boolean {
    const { pointer } = this;
    return (
      pointer.isHeld('right') ||
      pointer.isHeld('middle') ||
      (pointer.isHeld('left') && this.input.isHeld('sprint'))
    );
  }

  private turn(delta: number, zoom: number, viewHeight: number): boolean {
    const { pointer } = this;
    if (pointer.isHeld('left') && !this.isSliding) {
      const speed = (Math.PI * 2 * CAMERA.rotateSpeed) / viewHeight / zoom;
      this.pendingAzimuth -= pointer.dragX * speed;
      this.pendingPolar -= pointer.dragY * speed;
    }
    const share = frameShare(PHOTO.camera.damping, delta);
    const azimuth = this.pendingAzimuth * share;
    const polar = this.pendingPolar * share;
    this.pendingAzimuth -= azimuth;
    this.pendingPolar -= polar;
    this.offset.theta += azimuth;
    this.offset.phi += polar;
    return Math.abs(azimuth) + Math.abs(polar) > PhotoCamera.STILL;
  }

  private move(delta: number, zoom: number): boolean {
    const { input, pan } = this;
    const across = Number(input.isHeld('right')) - Number(input.isHeld('left'));
    const ahead =
      Number(input.isHeld('forward')) - Number(input.isHeld('backward'));
    if (across === 0 && ahead === 0) return false;
    const step =
      (PHOTO.camera.panSpeed * Math.max(1, this.offset.radius) * delta) / zoom;
    this.right.setFromSphericalCoords(
      1,
      Math.PI / 2,
      this.offset.theta + Math.PI / 2,
    );
    this.forward.setFromSphericalCoords(
      1,
      Math.PI / 2,
      this.offset.theta + Math.PI,
    );
    pan.addScaledVector(this.right, across * step);
    pan.addScaledVector(this.forward, ahead * step);
    pan.clampLength(0, PHOTO.camera.maxPan);
    return true;
  }

  private slide(viewHeight: number): boolean {
    const { camera, pan, pointer } = this;
    if (!this.isSliding || (pointer.dragX === 0 && pointer.dragY === 0))
      return false;
    const view =
      2 *
      this.offset.radius *
      Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const step = view / viewHeight;
    this.right.setFromMatrixColumn(camera.matrixWorld, 0);
    this.above.setFromMatrixColumn(camera.matrixWorld, 1);
    pan.addScaledVector(this.right, -pointer.dragX * step);
    pan.addScaledVector(this.above, pointer.dragY * step);
    pan.clampLength(0, PHOTO.camera.maxPan);
    return true;
  }

  private approach(): boolean {
    const { wheel } = this.pointer;
    if (wheel === 0) return false;
    this.offset.radius *=
      PhotoCamera.ZOOM_PER_NOTCH **
      ((-wheel / PhotoCamera.WHEEL_STEP) * CAMERA.zoomSpeed);
    return true;
  }

  private stopAtWall(from: THREE.Vector3, to: THREE.Vector3): void {
    const direction = this.direction.subVectors(to, from);
    const distance = direction.length();
    if (distance <= CAMERA.blockMargin) return;
    direction.divideScalar(distance);
    const reach = this.physics.castCameraBlock(from, direction, distance);
    if (reach >= distance) return;
    to.copy(from).addScaledVector(
      direction,
      Math.max(0, reach - CAMERA.blockMargin),
    );
  }

  private liftAboveGround(point: THREE.Vector3, spot: PhotoSpot): void {
    const ground = spot.heightField?.getHeight(point.x, point.z) ?? -Infinity;
    const floor = Math.max(ground, spot.floor) + PHOTO.camera.groundClearance;
    if (point.y < floor) point.y = floor;
  }

  private static groundAt(
    focus: THREE.Vector3,
    { feet, heightField }: PhotoSpot,
    away: number,
  ): number {
    const height = heightField?.getHeight(focus.x, focus.z) ?? feet.y;
    const isRaised = feet.y - height > PHOTO.camera.rideHeight;
    return isRaised && away < 1 ? feet.y : height;
  }

  private static fovAt(zoom: number): number {
    const { degToRad, radToDeg } = THREE.MathUtils;
    return radToDeg(2 * Math.atan(Math.tan(degToRad(CAMERA.fov / 2)) / zoom));
  }
}
