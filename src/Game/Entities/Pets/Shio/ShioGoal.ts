import { SHIO } from '../../../../Config/shio';
import type { NavPoint } from '../../../../Types/navigation';
import type { InyoSense, ShioBody } from '../../../../Types/shio';
import type ShioNav from './ShioNav';

export default class ShioGoal {
  private readonly nav: ShioNav;
  private readonly goal: NavPoint;
  private readonly hold: NavPoint; // spot he waits at while she is off the ground
  private readonly herLast: NavPoint; // last open spot she stood on, NaN until one
  private holdFromX: number; // m, where she was when the hold spot was picked, NaN for none
  private holdFromZ: number;
  private settleX: number; // m, the goal he gave up on, NaN for none
  private settleZ: number;
  private blockedTime: number; // s getting nowhere toward the goal
  private offGridTime: number; // s since he left the grid
  private lostTime: number; // s cut off from her patch of ground

  public constructor(nav: ShioNav) {
    this.nav = nav;
    this.goal = { x: 0, z: 0 };
    this.hold = { x: 0, z: 0 };
    this.herLast = { x: Number.NaN, z: Number.NaN };
    this.holdFromX = Number.NaN;
    this.holdFromZ = Number.NaN;
    this.settleX = Number.NaN;
    this.settleZ = Number.NaN;
    this.blockedTime = 0;
    this.offGridTime = 0;
    this.lostTime = 0;
  }

  public get isSettled(): boolean {
    return !Number.isNaN(this.settleX);
  }

  public reset(): void {
    this.holdFromX = Number.NaN;
    this.settleX = Number.NaN;
    this.blockedTime = 0;
    this.offGridTime = 0;
    this.lostTime = 0;
    this.nav.isOffGrid = false;
  }

  public updateGrid(
    inyo: Readonly<InyoSense>,
    body: Readonly<ShioBody>,
    distance: number,
    isOnGround: boolean,
    delta: number,
  ): void {
    const nav = this.nav;
    const config = SHIO.nav;
    const herRegion = nav.regionAt(inyo.x, inyo.z);
    if (nav.isOffGrid) {
      this.offGridTime += delta;
      const herIsland = this.herIsland(inyo);
      const isBack =
        this.offGridTime > config.offGridMin &&
        nav.regionAt(body.x, body.z) === herRegion &&
        nav.isOpenIn(body.x, body.z, herRegion) &&
        (herIsland < 0 || nav.islandAt(body.x, body.z) === herIsland);
      if (isBack) {
        nav.isOffGrid = false;
        nav.region = herRegion;
        nav.reset();
        this.lostTime = 0;
      }
      return;
    }
    let isLost =
      herRegion >= 0 &&
      herRegion !== nav.region &&
      distance > config.otherRegion;
    if (isOnGround && !isLost) {
      const herIsland = this.herIsland(inyo);
      const isCutOff =
        herIsland >= 0 && nav.islandAt(body.x, body.z) !== herIsland;
      this.lostTime =
        isCutOff || body.stuckTime > config.stuckFrom
          ? this.lostTime + delta
          : Math.max(0, this.lostTime - delta);
      isLost = this.lostTime > config.cutOffTime;
    }
    if (!isLost) return;
    nav.isOffGrid = true;
    this.offGridTime = 0;
    this.lostTime = 0;
  }

  public pick(
    slotX: number,
    slotZ: number,
    inyo: Readonly<InyoSense>,
    isOnGround: boolean,
  ): NavPoint | null {
    const goal = this.goal;
    if (this.nav.isOffGrid) {
      goal.x = slotX;
      goal.z = slotZ;
      return goal;
    }
    const picked = isOnGround
      ? this.groundGoal(slotX, slotZ, inyo)
      : this.holdGoal(inyo);
    if (!picked) return null;
    goal.x = picked.x;
    goal.z = picked.z;
    if (
      this.isSettled &&
      Math.hypot(goal.x - this.settleX, goal.z - this.settleZ) >
        SHIO.nav.settleMoved
    )
      this.settleX = Number.NaN;
    return goal;
  }

  public shouldSettle(
    body: Readonly<ShioBody>,
    distance: number,
    isOnGround: boolean,
    delta: number,
  ): boolean {
    const config = SHIO.nav;
    this.blockedTime =
      this.nav.isBlocked || body.stuckTime > config.stuckFrom
        ? this.blockedTime + delta
        : 0;
    if (
      this.blockedTime <= config.settleBlocked ||
      (isOnGround && distance >= config.settleWithin)
    )
      return false;
    this.settleX = this.goal.x;
    this.settleZ = this.goal.z;
    this.blockedTime = 0;
    return true;
  }

  public clearBlocked(): void {
    this.blockedTime = 0;
  }

  private herIsland(inyo: Readonly<InyoSense>): number {
    const nav = this.nav;
    const here = nav.islandAt(inyo.x, inyo.z);
    if (here >= 0) return here;
    if (!nav.nearestOpen(inyo.x, inyo.z, SHIO.nav.herStand)) return -1;
    return nav.islandAt(nav.point.x, nav.point.z);
  }

  private groundGoal(
    slotX: number,
    slotZ: number,
    inyo: Readonly<InyoSense>,
  ): NavPoint {
    const nav = this.nav;
    const config = SHIO.nav;
    this.holdFromX = Number.NaN;
    this.herLast.x = inyo.x;
    this.herLast.z = inyo.z;
    const island = this.herIsland(inyo);
    if (nav.isOpen(slotX, slotZ, island)) {
      this.goal.x = slotX;
      this.goal.z = slotZ;
      return this.goal;
    }
    if (
      nav.nearestOpen(slotX, slotZ, config.slotSnap, island) ||
      nav.nearestOpen(inyo.x, inyo.z, config.herSnap, island)
    )
      return nav.point;
    this.goal.x = slotX;
    this.goal.z = slotZ;
    return this.goal;
  }

  private holdGoal(inyo: Readonly<InyoSense>): NavPoint | null {
    const hold = this.hold;
    const hasHold = !Number.isNaN(this.holdFromX);
    if (
      hasHold &&
      Math.hypot(inyo.x - this.holdFromX, inyo.z - this.holdFromZ) <=
        SHIO.nav.holdMoved
    )
      return hold;
    this.holdFromX = inyo.x;
    this.holdFromZ = inyo.z;
    const nav = this.nav;
    if (nav.nearestOpen(inyo.x, inyo.z, SHIO.nav.herSnap)) {
      hold.x = nav.point.x;
      hold.z = nav.point.z;
      return hold;
    }
    if (hasHold) return hold;
    if (Number.isNaN(this.herLast.x)) {
      this.holdFromX = Number.NaN;
      return null;
    }
    hold.x = this.herLast.x;
    hold.z = this.herLast.z;
    return hold;
  }
}
