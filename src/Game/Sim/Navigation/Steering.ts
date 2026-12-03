import { NAVIGATION } from '../../../Config/navigation';
import type { NavAvoid, SteerAgent } from '../../../Types/navigation';
import type NavGrid from './NavGrid';

export default class Steering {
  private readonly grid: NavGrid;
  private readonly headingX: Float32Array;
  private readonly headingZ: Float32Array;

  public constructor(grid: NavGrid) {
    const count = NAVIGATION.directions;
    this.grid = grid;
    this.headingX = new Float32Array(count);
    this.headingZ = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.headingX[i] = Math.sin((i / count) * Math.PI * 2);
      this.headingZ[i] = Math.cos((i / count) * Math.PI * 2);
    }
  }

  public static createAgent(): SteerAgent {
    return {
      x: 0,
      z: 0,
      yaw: 0,
      side: 1,
      lastDirection: -1,
      clear: 1,
      sideCooldown: 0,
    };
  }

  public steer(
    agent: SteerAgent,
    towardX: number,
    towardZ: number,
    region: number,
    speed: number,
    avoid: readonly NavAvoid[] | null = null,
  ): number {
    const config = NAVIGATION.steer;
    const length = Math.hypot(towardX, towardZ) || 1;
    const goalX = towardX / length;
    const goalZ = towardZ / length;
    const look = Math.max(config.minLook, speed * config.lookPerSpeed);
    const facingX = Math.sin(agent.yaw);
    const facingZ = Math.cos(agent.yaw);
    let best = -1;
    let bestScore = -Infinity;
    let bestDanger = 1;
    for (let i = 0; i < NAVIGATION.directions; i++) {
      const headingX = this.headingX[i] ?? 0;
      const headingZ = this.headingZ[i] ?? 0;
      const danger = Math.max(
        this.groundDanger(agent, headingX, headingZ, region, look),
        this.avoidDanger(agent, headingX, headingZ, look, avoid),
      );
      const towardGoal = headingX * goalX + headingZ * goalZ;
      const side = (headingX * -goalZ + headingZ * goalX) * agent.side;
      const interest = (towardGoal + 1) * 0.5;
      const keep = i === agent.lastDirection ? config.keepBonus : 0;
      const score =
        interest * interest * (1 - danger) +
        config.facingWeight * (headingX * facingX + headingZ * facingZ) +
        config.sideWeight * side -
        danger * config.dangerPenalty +
        keep;
      if (score > bestScore) {
        bestScore = score;
        best = i;
        bestDanger = danger;
      }
    }
    if (bestDanger >= 1 && look > config.minLook)
      return this.steer(agent, towardX, towardZ, region, 0, avoid);
    agent.clear = 1 - bestDanger;
    agent.lastDirection = best;
    const bestX = this.headingX[best] ?? 0;
    const bestZ = this.headingZ[best] ?? 0;
    if (
      bestDanger === 0 &&
      bestX * goalX + bestZ * goalZ > config.exactDot &&
      !this.blockedAhead(agent.x, agent.z, goalX, goalZ, region, look)
    ) {
      return Math.atan2(goalX, goalZ);
    }
    agent.sideCooldown -= 1;
    if (bestDanger >= config.boxedDanger && agent.sideCooldown <= 0) {
      agent.side = -agent.side;
      agent.sideCooldown = config.sideCooldown;
    }
    return Math.atan2(bestX, bestZ);
  }

  private groundDanger(
    agent: SteerAgent,
    headingX: number,
    headingZ: number,
    region: number,
    look: number,
  ): number {
    const config = NAVIGATION.steer;
    let danger = this.isBlockedNear(
      agent.x,
      agent.z,
      headingX,
      headingZ,
      region,
      config.probeSpacing * look,
    )
      ? config.probeWeights[0]
      : 0;
    for (let probe = 1; probe <= config.probes; probe++) {
      const reach = probe * config.probeSpacing * look;
      const cost = this.grid.cost(
        agent.x + headingX * reach,
        agent.z + headingZ * reach,
        region,
      );
      const weight = config.probeWeights[probe - 1] ?? 0;
      if (!cost) danger = Math.max(danger, weight);
      else if (cost > NAVIGATION.flatCost * config.steepFactor) {
        danger = Math.max(danger, weight * config.steepDanger);
      }
    }
    return danger;
  }

  private avoidDanger(
    agent: SteerAgent,
    headingX: number,
    headingZ: number,
    look: number,
    avoid: readonly NavAvoid[] | null,
  ): number {
    if (!avoid) return 0;
    const config = NAVIGATION.steer;
    const reach = look * config.avoidReach;
    let danger = 0;
    for (const circle of avoid) {
      const offsetX = circle.x - agent.x;
      const offsetZ = circle.z - agent.z;
      const distance = Math.hypot(offsetX, offsetZ);
      if (distance > circle.radius + reach) continue;
      const ahead = (offsetX * headingX + offsetZ * headingZ) / (distance || 1);
      if (ahead > config.avoidAhead) {
        danger = Math.max(
          danger,
          ahead * (1 - Math.max(0, distance - circle.radius) / reach),
        );
      }
    }
    return danger;
  }

  private blockedAhead(
    x: number,
    z: number,
    headingX: number,
    headingZ: number,
    region: number,
    look: number,
  ): boolean {
    const config = NAVIGATION.steer;
    if (
      this.isBlockedNear(
        x,
        z,
        headingX,
        headingZ,
        region,
        config.probeSpacing * look,
      )
    )
      return true;
    for (let probe = 1; probe <= config.probes; probe++) {
      const reach = probe * config.probeSpacing * look;
      if (!this.grid.cost(x + headingX * reach, z + headingZ * reach, region)) {
        return true;
      }
    }
    return false;
  }

  private isBlockedNear(
    x: number,
    z: number,
    headingX: number,
    headingZ: number,
    region: number,
    reach: number,
  ): boolean {
    const config = NAVIGATION.steer;
    for (let along = config.nearStep; along < reach; along += config.nearStep) {
      if (!this.grid.cost(x + headingX * along, z + headingZ * along, region))
        return true;
    }
    return false;
  }
}
