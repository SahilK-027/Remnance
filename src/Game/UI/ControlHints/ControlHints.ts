import './controlHints.scss';
import { CONTROL_HINTS } from '../../../Config/controlHints';
import { KEY_BINDINGS } from '../../../Config/input';
import type {
  ControlHintRow,
  ControlHintsView,
  HintKey,
} from '../../../Types/controlHints';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './controlHints.html?raw';

export default class ControlHints {
  private readonly element: HTMLElement;
  private readonly stack: HudStack;
  private shown: ControlHintsView | null;

  public isEnabled: boolean; // the player's Control hints setting

  public constructor(stack: HudStack, isEnabled: boolean) {
    this.element = elementFromTemplate(template, 'ControlHints');
    this.stack = stack;
    this.shown = null;
    this.isEnabled = isEnabled;
    stack.add(this.element);
    stack.setVisible(this.element, false);
  }

  public show(view: ControlHintsView | null): void {
    const next = this.isEnabled ? view : null;
    if (next === this.shown) return;
    this.shown = next;
    this.stack.setVisible(this.element, next !== null);
    if (next) {
      this.element.replaceChildren(
        ...CONTROL_HINTS.views[next].map((row) => ControlHints.row(row)),
      );
    }
  }

  public destroy(): void {
    this.element.remove();
  }

  private static row(row: ControlHintRow): HTMLElement {
    const element = document.createElement('div');
    element.className = 'control-hints-row';
    row.keys.forEach((key, index) => {
      if (index > 0)
        element.append(ControlHints.span('control-hints-or', 'or'));
      element.append(
        ControlHints.span('control-hints-key', ControlHints.label(key)),
      );
    });
    element.append(ControlHints.span('control-hints-label', row.label));
    return element;
  }

  private static span(className: string, text: string): HTMLElement {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    return span;
  }

  private static label(key: HintKey): string {
    if (key === 'rightClick' || key === 'click')
      return CONTROL_HINTS.mouse[key];
    return keyLabel(KEY_BINDINGS[key][0]);
  }
}
