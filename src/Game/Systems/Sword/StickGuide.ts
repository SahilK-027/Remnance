import * as THREE from 'three';
import { HEALTH_BAR } from '../../../Config/healthBar';
import { STICK } from '../../../Config/stick';
import type { StickGuideSetup } from '../../../Types/stick';
import HealthBars from '../../Entities/Animals/HealthBars';

export default class StickGuide {
  private static readonly ARROW = 0;

  private readonly setup: StickGuideSetup;
  private readonly arrow: HealthBars;
  private goal: THREE.Vector3 | null; // the stick she is sent to
  private readonly tip: THREE.Vector3; // of the arrow, it bobs
  private time: number;
  private least: number; // nearest she has been to it

  public constructor(setup: StickGuideSetup) {
    this.setup = setup;
    this.arrow = new HealthBars(setup.scene, {
      ...HEALTH_BAR,
      ...STICK.guide.arrow,
      hasBar: false,
      most: 1,
    });
    this.goal = null;
    this.tip = new THREE.Vector3();
    this.time = 0;
    this.least = Infinity;
  }

  public hideArrow(): void {
    this.arrow.hide();
  }

  public update(delta: number): void {
    this.lead(delta);
    this.arrow.update(delta);
  }

  public destroy(): void {
    this.arrow.destroy();
  }

  private lead(delta: number): void {
    const { player, lessons, sticks, isArmed, isRegionOpen } = this.setup;
    if (!lessons.hasSeen('stick') && isArmed()) lessons.dismiss('stick');
    if (lessons.hasSeen('stick') || !lessons.isEnabled) return;
    if (!lessons.hasSeen('firstSteps')) return;
    lessons.offer('stick');
    const isAsked = lessons.activeId === 'stick';
    if (!isAsked || !this.goal)
      this.goal = sticks.nearestOpen(player.position, isRegionOpen);
    if (!this.goal) return;
    if (isAsked && this.hasWalkedAway(this.goal)) {
      lessons.dismiss('stick');
      return;
    }
    this.point(this.goal, delta);
  }

  private point(goal: THREE.Vector3, delta: number): void {
    const { rise, time } = STICK.guide.bob;
    this.time += delta;
    const wave = 0.5 - 0.5 * Math.cos((this.time / time) * Math.PI * 2);
    this.tip.copy(goal);
    this.tip.y += rise * wave;
    this.arrow.show(StickGuide.ARROW, this.tip, 1, 'locked');
  }

  private hasWalkedAway(goal: THREE.Vector3): boolean {
    const { x, z } = this.setup.player.position;
    const distance = Math.hypot(goal.x - x, goal.z - z);
    this.least = Math.min(this.least, distance);
    return distance > this.least + STICK.guide.leaveAfter;
  }
}
