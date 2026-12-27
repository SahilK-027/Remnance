import './hud.scss';
import './toolBelt.scss';
import type { HudRegionName } from '../../../Types/hud';
import { elementFromTemplate } from '../../Utils/template';
import HudStack from './HudStack';
import template from './hud.html?raw';

export default class Hud {
  private static readonly REGIONS: readonly HudRegionName[] = [
    'status',
    'map',
    'race',
    'notice',
    'actions',
    'gear',
    'tools',
    'belt',
  ];

  private static readonly COVERED: readonly string[] = [
    'hidden',
    'racing',
    'scoped',
    'downed',
  ];

  private readonly element: HTMLElement;
  private readonly stacks: Map<HudRegionName, HudStack>;

  public constructor() {
    this.element = elementFromTemplate(template, 'Hud');
    this.stacks = new Map();
    this.setStacks();
    document.body.appendChild(this.element);
  }

  public get isClear(): boolean {
    return !Hud.COVERED.some((name) => this.element.classList.contains(name));
  }

  public set hidden(hidden: boolean) {
    this.element.classList.toggle('hidden', hidden);
  }

  public set isRacing(isRacing: boolean) {
    this.element.classList.toggle('racing', isRacing);
  }

  public set isScoped(isScoped: boolean) {
    this.element.classList.toggle('scoped', isScoped);
  }

  public set isDowned(isDowned: boolean) {
    this.element.classList.toggle('downed', isDowned);
  }

  public set isTitled(isTitled: boolean) {
    this.element.classList.toggle('titled', isTitled);
  }

  public set hasMinimap(hasMinimap: boolean) {
    this.element.classList.toggle('mapless', !hasMinimap);
  }

  public stack(name: HudRegionName): HudStack {
    const stack = this.stacks.get(name);
    if (!stack) throw new Error(`Hud has no ${name} region`);
    return stack;
  }

  public attach(element: HTMLElement): void {
    this.element.appendChild(element);
  }

  public destroy(): void {
    for (const stack of this.stacks.values()) stack.destroy();
    this.element.remove();
  }

  private setStacks(): void {
    for (const name of Hud.REGIONS) {
      const region = this.element.querySelector<HTMLElement>(
        `[data-region="${name}"]`,
      );
      if (!region) throw new Error(`Hud template has no ${name} region`);
      const entrance = name === 'belt' ? 'pop' : 'rise';
      this.stacks.set(name, new HudStack(region, entrance));
    }
  }
}
