import { FIGHT_VIEW } from '../../../Config/fightView';
import type FightView from './FightView';

export default class StepAside {
  private readonly view: FightView;
  private isGoing: boolean;
  private seenFor: number; // in Inyo's view without a break
  private sincePick: number;

  public readonly goal: { x: number; z: number };

  public constructor(view: FightView) {
    this.view = view;
    this.isGoing = false;
    this.seenFor = 0;
    this.sincePick = Infinity;
    this.goal = { x: 0, z: 0 };
  }

  public get isDue(): boolean {
    return this.view.isOn;
  }

  public isFar(x: number, z: number): boolean {
    return this.view.distanceToInyo(x, z) > FIGHT_VIEW.far;
  }

  public update(x: number, z: number, delta: number): boolean {
    const { view, goal } = this;
    const { patience, newSpot, arrived } = FIGHT_VIEW;
    this.seenFor = view.isSeen(x, z) ? this.seenFor + delta : 0;
    this.sincePick += delta;
    const isInTheWay = this.seenFor >= patience;
    const mayPick = !this.isGoing || this.sincePick >= newSpot;
    if ((isInTheWay || this.isFar(x, z)) && mayPick) {
      view.waitSpot(x, z, goal);
      this.sincePick = 0;
      this.isGoing = true;
    }
    if (Math.hypot(goal.x - x, goal.z - z) < arrived) this.isGoing = false;
    return this.isGoing;
  }
}
