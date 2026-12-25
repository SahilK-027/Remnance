import './statusBar.scss';
import type HudStack from '../Hud/HudStack';

export default class StatusBar {
  public readonly element: HTMLElement;

  public constructor(stack: HudStack) {
    this.element = document.createElement('div');
    this.element.className = 'status-bar';
    stack.add(this.element);
    stack.setVisible(this.element, true);
  }

  public destroy(): void {
    this.element.remove();
  }
}
