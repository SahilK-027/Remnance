import './mazeChip.scss';
import { NOTICES } from '../../../Config/hud';
import { KEY_BINDINGS } from '../../../Config/input';
import type { MazeChipEvents, MazeMapView } from '../../../Types/shrineHud';
import EventEmitter from '../../Core/EventEmitter';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './mazeChip.html?raw';

export default class MazeChip {
  private readonly element: HTMLButtonElement;
  private readonly label: HTMLElement;
  private readonly stack: HudStack;

  public readonly events: EventEmitter<MazeChipEvents>;

  public constructor(stack: HudStack) {
    const element = elementFromTemplate(template, 'MazeChip');
    const label = element.querySelector<HTMLElement>('.maze-chip-label');
    const icon = element.querySelector('.maze-chip-use');
    const key = element.querySelector('.maze-chip-key');
    if (!(element instanceof HTMLButtonElement) || !label || !icon || !key) {
      throw new Error('MazeChip template is missing parts');
    }
    this.element = element;
    this.label = label;
    icon.setAttribute('href', `${NOTICES.iconSheet}#eye`);
    key.textContent = keyLabel(KEY_BINDINGS.mazeMap[0]);
    this.events = new EventEmitter();
    this.element.addEventListener('click', this.onClick);
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: MazeMapView | null): void {
    const isShown = view?.isInside ?? false;
    this.stack.setVisible(this.element, isShown);
    if (!view || !isShown) return;
    if (this.label.textContent !== view.chip)
      this.label.textContent = view.chip;
  }

  public destroy(): void {
    this.element.removeEventListener('click', this.onClick);
    this.events.destroy();
    this.element.remove();
  }

  private readonly onClick = (event: MouseEvent): void => {
    event.preventDefault();
    this.element.blur();
    this.events.emit('pressed');
  };
}
