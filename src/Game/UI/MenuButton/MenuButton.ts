import './menuButton.scss';
import { linkIcons } from '../../Utils/icons';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './menuButton.html?raw';

export default class MenuButton {
  private readonly element: HTMLElement;
  private readonly onPress: () => void;

  public constructor(stack: HudStack, onPress: () => void) {
    this.element = elementFromTemplate(template, 'MenuButton');
    linkIcons(this.element);
    this.onPress = onPress;
    this.element.addEventListener('click', this.onClick);
    stack.add(this.element);
    stack.setVisible(this.element, true);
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
