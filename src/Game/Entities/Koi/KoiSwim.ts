import * as THREE from 'three';
import { KOI } from '../../../Config/koi';
import type { Fish, KoiParams } from '../../../Types/koi';
import { shortestAngle } from '../../Utils/angle';
import type HeightField from '../../World/Terrain/HeightField';

export default class KoiSwim {
  private static readonly PROBE_STEP = 0.5;
  private static readonly OPEN_HEADINGS = 8;
  private static readonly OPEN_REACH = 0.6; // of the look-ahead, where open headings are sampled
  private static readonly FLEE_REACH = 0.75;
  private static readonly FLEE_TURN_BOOST = 2;
  private static readonly ESCAPE_TURN = 3;
  private static readonly WANDER_START = 0.6; // of the wander radius, where the pull home begins
  private static readonly DEPTH_SCORE_CAP = 6;

  private readonly heightField: HeightField;
  private readonly params: KoiParams;
  private readonly waterLevel: number;

  public constructor(
    heightField: HeightField,
    params: KoiParams,
    waterLevel: number,
  ) {
    this.heightField = heightField;
    this.params = params;
    this.waterLevel = waterLevel;
  }

  public restY({ position }: Fish, elapsed: number): number {
    const bob =
      Math.sin(elapsed * KOI.bobRate + position.x * 0.5) * KOI.bobHeight;
    const bed = this.heightField.getHeight(position.x, position.z);
    return Math.min(
      Math.max(
        this.waterLevel + this.params.swimDepth + bob,
        bed + KOI.bedClearance,
      ),
      this.waterLevel - KOI.surfaceClearance,
    );
  }

  public update(
    fish: Fish,
    delta: number,
    elapsed: number,
    frame: number,
    threatX: number,
    threatZ: number,
    threatRadius: number,
    fearShare: number,
  ): void {
    const { params } = this;
    const { position } = fish;
    const startYaw = fish.yaw;
    const requiredDepth = Math.abs(params.swimDepth) + params.minSwimDepth;

    let targetFear = 0;
    const awayX = position.x - threatX;
    const awayZ = position.z - threatZ;
    const threatDistance = Math.hypot(awayX, awayZ);
    if (
      fish.escapeTime <= 0 &&
      threatDistance < threatRadius &&
      threatDistance > 0.01
    ) {
      const closeness = 1 - threatDistance / threatRadius;
      targetFear = closeness * fearShare;
      let fleeYaw = Math.atan2(awayX, awayZ);
      const reach = params.lookAhead * KoiSwim.FLEE_REACH;
      const aheadDepth = this.depthAt(
        position.x + Math.sin(fleeYaw) * reach,
        position.z + Math.cos(fleeYaw) * reach,
      );
      if (aheadDepth < requiredDepth) {
        fleeYaw = this.openHeading(fish, fleeYaw, requiredDepth);
      }
      KoiSwim.turn(
        fish,
        fleeYaw,
        params.turnSpeed * delta * (1 + closeness * KoiSwim.FLEE_TURN_BOOST),
      );
    }

    fish.fear += (targetFear - fish.fear) * params.fearRate * delta;
    const swimDelta = delta * (1 + fish.fear * (params.fearSpeed - 1));

    if (fish.escapeTime > 0) {
      fish.escapeTime = Math.max(0, fish.escapeTime - delta);
    }
    if (this.depthAt(position.x, position.z) < requiredDepth) {
      KoiSwim.turn(
        fish,
        this.openHeading(fish, null, requiredDepth),
        params.turnSpeed * KoiSwim.ESCAPE_TURN * swimDelta,
      );
      fish.escapeTime = KOI.escapeTime;
    } else {
      this.avoidShore(fish, swimDelta, frame, requiredDepth);
    }

    this.pullHome(fish, swimDelta);
    const { meander, glide } = KOI;
    const calm = 1 - Math.min(1, fish.fear);
    fish.yaw +=
      Math.sin(elapsed * meander.rate + fish.phase * 3) *
      meander.turn *
      calm *
      delta;

    const beat = elapsed * glide.rate + fish.phase;
    const surge = 1 + Math.sin(beat - glide.lag) * glide.speed * calm;
    const step = params.swimSpeed * fish.pace * surge * swimDelta;
    position.x += Math.sin(fish.yaw) * step;
    position.z += Math.cos(fish.yaw) * step;
    this.moveBody(fish, delta, step, Math.sin(beat) * calm, startYaw);

    position.y = this.restY(fish, elapsed);
  }

  private moveBody(
    fish: Fish,
    delta: number,
    step: number,
    drive: number,
    startYaw: number,
  ): void {
    if (delta <= 0) return;
    const { bend, glide, bodyLength, maxStroke } = KOI;
    const push = 1 + drive * glide.sway;
    const strideLength = this.params.stride * bodyLength * fish.scale;
    const strokeStep = ((Math.PI * 2 * step) / strideLength) * push;
    fish.stroke += Math.min(strokeStep, maxStroke * delta);
    fish.stroke %= Math.PI * 2;
    fish.sway = push;
    const wanted = THREE.MathUtils.clamp(
      ((fish.yaw - startYaw) / delta) * bend.perTurn,
      -bend.max,
      bend.max,
    );
    fish.bend = THREE.MathUtils.damp(fish.bend, wanted, bend.rate, delta);
    fish.roll = -fish.bend * bend.bank;
  }

  private avoidShore(
    fish: Fish,
    swimDelta: number,
    frame: number,
    requiredDepth: number,
  ): void {
    const { lookAhead } = this.params;
    const probeX = fish.position.x + Math.sin(fish.yaw) * lookAhead;
    const probeZ = fish.position.z + Math.cos(fish.yaw) * lookAhead;
    if ((frame + fish.index) % KOI.probeEvery === 0) {
      this.probe(fish, probeX, probeZ);
    }
    if (
      this.depthAt(probeX, probeZ) >= requiredDepth &&
      fish.probeSlope <= KOI.maxSlope
    ) {
      return;
    }
    const normalLength = Math.hypot(fish.probeNormalX, fish.probeNormalZ);
    let wantedYaw = fish.yaw + Math.PI;
    if (normalLength * normalLength > 0.001) {
      const normalX = fish.probeNormalX / normalLength;
      const normalZ = fish.probeNormalZ / normalLength;
      const headingX = Math.sin(fish.yaw);
      const headingZ = Math.cos(fish.yaw);
      const along = headingX * normalX + headingZ * normalZ;
      wantedYaw = Math.atan2(
        headingX - 2 * along * normalX,
        headingZ - 2 * along * normalZ,
      );
    }
    KoiSwim.turn(fish, wantedYaw, this.params.turnSpeed * swimDelta);
  }

  private pullHome(fish: Fish, swimDelta: number): void {
    const { wanderRadius, wanderReturnBias, turnSpeed } = this.params;
    const fromHomeX = fish.position.x - fish.homeX;
    const fromHomeZ = fish.position.z - fish.homeZ;
    const homeDistance = Math.hypot(fromHomeX, fromHomeZ);
    if (homeDistance <= 0.01) return;
    const edge =
      (homeDistance - wanderRadius * KoiSwim.WANDER_START) /
      (wanderRadius * (1 - KoiSwim.WANDER_START));
    if (edge <= 0) return;
    const pull = edge * wanderReturnBias;
    const wantedX =
      Math.sin(fish.yaw) * (1 - pull) - (fromHomeX / homeDistance) * pull;
    const wantedZ =
      Math.cos(fish.yaw) * (1 - pull) - (fromHomeZ / homeDistance) * pull;
    KoiSwim.turn(fish, Math.atan2(wantedX, wantedZ), turnSpeed * swimDelta);
  }

  private probe(fish: Fish, x: number, z: number): void {
    const step = KoiSwim.PROBE_STEP;
    const left = this.heightField.getHeight(x - step, z);
    const right = this.heightField.getHeight(x + step, z);
    const back = this.heightField.getHeight(x, z - step);
    const front = this.heightField.getHeight(x, z + step);
    fish.probeSlope = Math.hypot(right - left, front - back) / (2 * step);
    const length = Math.hypot(left - right, 2 * step, back - front);
    fish.probeNormalX = (left - right) / length;
    fish.probeNormalZ = (back - front) / length;
  }

  private openHeading(
    fish: Fish,
    preferYaw: number | null,
    requiredDepth: number,
  ): number {
    const reach = this.params.lookAhead * KoiSwim.OPEN_REACH;
    const preferX = preferYaw === null ? 0 : Math.sin(preferYaw);
    const preferZ = preferYaw === null ? 0 : Math.cos(preferYaw);
    let bestScore = -Infinity;
    let bestYaw = fish.yaw;
    for (let i = 0; i < KoiSwim.OPEN_HEADINGS; i++) {
      const yaw = (i / KoiSwim.OPEN_HEADINGS) * Math.PI * 2;
      const headingX = Math.sin(yaw);
      const headingZ = Math.cos(yaw);
      const depth = this.depthAt(
        fish.position.x + headingX * reach,
        fish.position.z + headingZ * reach,
      );
      const score =
        (depth >= requiredDepth ? 100 : 0) +
        (headingX * preferX + headingZ * preferZ) * 2 +
        Math.min(depth, KoiSwim.DEPTH_SCORE_CAP) * 0.2;
      if (score <= bestScore) continue;
      bestScore = score;
      bestYaw = yaw;
    }
    return bestYaw;
  }

  private depthAt(x: number, z: number): number {
    return this.waterLevel - this.heightField.getHeight(x, z);
  }

  private static turn(fish: Fish, wantedYaw: number, maxStep: number): void {
    const offset = shortestAngle(fish.yaw, wantedYaw);
    fish.yaw += Math.max(-maxStep, Math.min(maxStep, offset));
  }
}
