import * as THREE from 'three';
import { BOAT } from '../../../Config/boat';
import type { LeverNotch } from '../../../Types/boat';
import Spring from '../../Utils/Spring';

export default class BoatLever {
  private static readonly HOLDS_FROM = 0.85; // share of the grip that can move the lever
  private static readonly FIRST_NOTCH = 0.35; // share of the way ahead a light push gives
  private static readonly SLACK = 0.05; // off the stop before the wheels bite

  private readonly spring: Spring;
  private restTime: number;

  public readonly handle: THREE.Object3D;
  public grip: number; // 0 her hand is in her lap, 1 round the rope
  public notch: LeverNotch;
  public wanted: LeverNotch;

  public constructor(handle: THREE.Object3D) {
    const { stop, stiffness, damping } = BOAT.lever;
    this.handle = handle;
    this.spring = new Spring(stiffness, damping, stop);
    this.restTime = Infinity;
    this.grip = 0;
    this.notch = 0;
    this.wanted = 0;
    this.handle.rotation.z = stop;
  }

  public get lean(): number {
    const { stop, go } = BOAT.lever;
    const share = (this.spring.value - stop) / (go - stop);
    return THREE.MathUtils.clamp(share, -1, 1);
  }

  public get pulled(): number {
    const { stop, back } = BOAT.lever;
    const share = (stop - this.spring.value) / (stop - back);
    return THREE.MathUtils.clamp(share, 0, 1);
  }

  public take(): void {
    this.grip = 1;
    this.notch = 1;
    this.wanted = 1;
    this.restTime = 0;
    this.spring.value = BOAT.lever.go;
    this.handle.rotation.z = this.spring.value;
  }

  public release(): void {
    this.restTime = Infinity;
    this.wanted = 0;
  }

  public update(
    wanted: LeverNotch,
    delta: number,
    isHandFree: boolean,
  ): number {
    const { stop, go, back } = BOAT.lever;
    const { letGoAfter, takeTime, leaveTime } = BOAT.lever;
    this.wanted = isHandFree ? wanted : 0;
    if (!isHandFree) this.restTime = letGoAfter;
    this.restTime = this.wanted === 0 ? this.restTime + delta : 0;
    const isTaken = this.restTime < letGoAfter;
    const change = isTaken ? delta / takeTime : -delta / leaveTime;
    this.grip = THREE.MathUtils.clamp(this.grip + change, 0, 1);
    this.notch = this.grip < BoatLever.HOLDS_FROM ? 0 : this.wanted;

    const target = [back, stop, go][this.notch + 1] ?? stop;
    const angle = this.spring.update(target, delta);
    this.handle.rotation.z = angle;
    return this.push(angle);
  }

  private push(angle: number): number {
    const { stop, go, back } = BOAT.lever;
    const { smoothstep, lerp } = THREE.MathUtils;
    const { SLACK, FIRST_NOTCH } = BoatLever;
    if (this.wanted > 0)
      return smoothstep(angle, stop + SLACK, lerp(stop, go, FIRST_NOTCH));
    if (this.wanted < 0)
      return -smoothstep(-angle, SLACK - stop, -back - SLACK);
    return 0;
  }
}
