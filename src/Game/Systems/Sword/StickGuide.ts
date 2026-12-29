import * as THREE from 'three';
import { HEALTH_BAR } from '../../../Config/healthBar';
import { STICK } from '../../../Config/stick';
import type { LessonId } from '../../../Types/lessons';
import type { StickGuideSetup } from '../../../Types/stick';
import HealthBars from '../../Entities/Animals/HealthBars';

export default class StickGuide {
  private static readonly ARROW = 0;
  private static readonly YIELDING: readonly LessonId[] = [
    'map',
    'toolWheel',
    'photo',
  ]; // lessons that can wait until she has the stick

  private readonly setup: StickGuideSetup;
  private readonly arrow: HealthBars;
  private readonly tip: THREE.Vector3; // of the arrow, it bobs
  private readonly seen: THREE.Vector3; // the stick on screen, -1 to 1
  private time: number;
  private isNear: boolean;

  public constructor(setup: StickGuideSetup) {
    this.setup = setup;
    this.arrow = new HealthBars(setup.scene, {
      ...HEALTH_BAR,
      ...STICK.guide.arrow,
      hasBar: false,
      most: 1,
    });
    this.tip = new THREE.Vector3();
    this.seen = new THREE.Vector3();
    this.time = 0;
    this.isNear = false;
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
    const goal = sticks.nearestOpen(player.position, isRegionOpen);
    const { from, until } = STICK.guide.near;
    const reach = this.isNear ? until : from;
    this.isNear = !!goal && goal.distanceTo(player.position) < reach;
    if (!goal || !this.isNear) {
      lessons.withdraw('stick');
      return;
    }
    this.point(goal, delta);
    this.teach(goal);
  }

  private teach(goal: THREE.Vector3): void {
    const { lessons } = this.setup;
    const { activeId } = lessons;
    if (activeId === 'stick' && lessons.isOnScreen) return;
    if (!this.isInView(goal)) {
      lessons.withdraw('stick');
      return;
    }
    if (activeId && StickGuide.YIELDING.includes(activeId))
      lessons.withdraw(activeId);
    lessons.offer('stick');
  }

  private isInView(goal: THREE.Vector3): boolean {
    const { edge } = STICK.guide;
    const { x, y, z } = this.seen.copy(goal).project(this.setup.camera);
    return Math.abs(x) < edge && Math.abs(y) < edge && Math.abs(z) < 1;
  }

  private point(goal: THREE.Vector3, delta: number): void {
    const { rise, time } = STICK.guide.bob;
    this.time += delta;
    const wave = 0.5 - 0.5 * Math.cos((this.time / time) * Math.PI * 2);
    this.tip.copy(goal);
    this.tip.y += rise * wave;
    this.arrow.show(StickGuide.ARROW, this.tip, 1, 'locked');
  }
}
