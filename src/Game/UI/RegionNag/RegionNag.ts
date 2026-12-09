import './regionNag.scss';
import type { RegionNagEvents } from '../../../Types/regions';
import EventEmitter from '../../Core/EventEmitter';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './regionNag.html?raw';

export default class RegionNag {
  private readonly element: HTMLElement;
  private readonly stack: HudStack;

  public readonly events: EventEmitter<RegionNagEvents>;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'RegionNag');
    this.events = new EventEmitter();
    this.element.addEventListener('click', this.onClick);
    this.stack = stack;
    stack.add(this.element);
  }

  public show(isShown: boolean): void {
    this.stack.setVisible(this.element, isShown);
  }

  public destroy(): void {
    this.element.removeEventListener('click', this.onClick);
    this.events.destroy();
    this.element.remove();
  }

  private readonly onClick = (): void => {
    this.element.blur();
    this.events.emit('pressed');
  };
}
