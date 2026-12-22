import './toolSlot.scss';
import { NOTICES } from '../../../Config/hud';
import { KEY_BINDINGS } from '../../../Config/input';
import type { ToolSlotView } from '../../../Types/hud';
import type { Action } from '../../../Types/input';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './toolSlot.html?raw';

export default class ToolSlot {
  private readonly element: HTMLButtonElement;
  private readonly stack: HudStack;
  private readonly onPress: () => void;
  private shownCooldown: number; // percent of the repack left on the face

  public constructor(
    stack: HudStack,
    icon: string,
    action: Action,
    label: string,
    onPress: () => void,
  ) {
    const element = elementFromTemplate(template, 'ToolSlot');
    const use = element.querySelector('.tool-slot-icon');
    const key = element.querySelector('.tool-slot-key');
    if (!(element instanceof HTMLButtonElement) || !use || !key) {
      throw new Error('ToolSlot template is missing parts');
    }
    this.element = element;
    use.setAttribute('href', `${NOTICES.iconSheet}#${icon}`);
    key.textContent = keyLabel(KEY_BINDINGS[action][0]);
    element.setAttribute('aria-label', label);
    this.stack = stack;
    this.onPress = onPress;
    this.shownCooldown = 0;
    element.addEventListener('click', this.onClick);
    stack.add(element);
  }

  public update({
    isShown,
    isUsable,
    isActive,
    cooldown = 0,
  }: ToolSlotView): void {
    this.stack.setVisible(this.element, isShown);
    this.element.classList.toggle('resting', !isUsable);
    this.element.classList.toggle('active', isUsable && isActive);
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
