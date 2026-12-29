import { FIGHT_VIEW } from '../../../Config/fightView';
import type FightView from './FightView';

export default class StepAside {
  private readonly view: FightView;
  private isGoing: boolean;

  public readonly goal: { x: number; z: number };

  public constructor(view: FightView) {
    this.view = view;
    this.isGoing = false;
    this.goal = { x: 0, z: 0 };
  }

  public get isDue(): boolean {
    return this.view.isOn;
  }

  public update(x: number, z: number): boolean {
    const { view, goal } = this;
    view.waitSpot(x, z, goal);
    if (view.isSeen(x, z) || view.distanceToInyo(x, z) > FIGHT_VIEW.far)
      this.isGoing = true;
    else if (Math.hypot(goal.x - x, goal.z - z) < FIGHT_VIEW.arrived)
      this.isGoing = false;
    return this.isGoing;
  }
}
