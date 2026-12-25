import './toolSlot.scss';
import { KEY_BINDINGS } from '../../../Config/input';
import type { ToolSlotView } from '../../../Types/hud';
import type { Action } from '../../../Types/input';
import { iconHref } from '../../Utils/icons';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './toolSlot.html?raw';

export default class ToolSlot {
  private readonly element: HTMLButtonElement;
  private readonly stack: HudStack;
  private readonly onPress: () => void;
  private readonly use: Element;
  private readonly image: HTMLImageElement;
  private shownIcon: string;
  private shownArt: string | null;
  private shownCooldown: number;

  public constructor(
    stack: HudStack,
    action: Action,
    label: string,
    onPress: () => void,
  ) {
    const element = elementFromTemplate(template, 'ToolSlot');
    const use = element.querySelector('.tool-slot-icon');
    const key = element.querySelector('.tool-slot-key');
    const image = element.querySelector('.tool-slot-art');
    if (
      !(element instanceof HTMLButtonElement) ||
      !(image instanceof HTMLImageElement) ||
      !use ||
      !key
    ) {
      throw new Error('ToolSlot template is missing parts');
    }
    this.element = element;
    this.use = use;
    this.image = image;
    this.shownIcon = '';
    this.shownArt = null;
    key.textContent = keyLabel(KEY_BINDINGS[action][0]);
    element.setAttribute('aria-label', label);
    this.stack = stack;
    this.onPress = onPress;
    this.shownCooldown = 0;
    element.addEventListener('click', this.onClick);
    stack.add(element);
  }

  public set hasNew(hasNew: boolean) {
    this.element.classList.toggle('has-new', hasNew);
  }

  public update({
    isShown,
    icon,
    art,
    isActive,
    cooldown,
  }: ToolSlotView): void {
    this.stack.setVisible(this.element, isShown);
    this.element.classList.toggle('active', isActive);
    if (icon !== this.shownIcon) {
      this.shownIcon = icon;
      this.use.setAttribute('href', iconHref(icon));
    }
    if (art !== this.shownArt) {
      this.shownArt = art;
      this.image.hidden = art === null;
      if (art) this.image.src = art;
      this.element.classList.toggle('has-art', art !== null);
    }
    const percent = cooldown > 0 ? Math.max(1, Math.round(cooldown * 100)) : 0;
    if (percent === this.shownCooldown) return;
    this.shownCooldown = percent;
    this.element.classList.toggle('cooldown', percent > 0);
    this.element.style.setProperty('--cooldown', String(percent / 100));
  }

  public destroy(): void {
    this.element.removeEventListener('click', this.onClick);
    this.element.remove();
  }

  private readonly onClick = (): void => {
    this.element.blur();
    this.onPress();
  };
}
