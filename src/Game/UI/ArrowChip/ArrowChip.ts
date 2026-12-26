import './arrowChip.scss';
import {
  INVENTORY_ARROWS,
  INVENTORY_MENU,
} from '../../../Config/inventoryMenu';
import type { ArrowKind } from '../../../Types/archery';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './arrowChip.html?raw';

export default class ArrowChip {
  private readonly element: HTMLElement;
  private readonly stack: HudStack;
  private readonly icon: HTMLImageElement;
  private readonly name: HTMLElement;
  private shownKind: ArrowKind | null;
  private isShown: boolean;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'ArrowChip');
    this.stack = stack;
    this.icon = templatePart(
      this.element,
      'img',
      HTMLImageElement,
      'ArrowChip',
    );
    this.name = templatePart(
      this.element,
      '.arrow-chip-name',
      HTMLElement,
      'ArrowChip',
    );
    this.shownKind = null;
    this.isShown = false;
    stack.add(this.element);
    stack.setVisible(this.element, false);
  }

  public update(kind: ArrowKind, isBowOut: boolean): void {
    if (isBowOut !== this.isShown) {
      this.isShown = isBowOut;
      this.stack.setVisible(this.element, isBowOut);
    }
    if (kind === this.shownKind) return;
    this.shownKind = kind;
    this.icon.src = INVENTORY_MENU.arrowArt.replace('{kind}', kind);
    this.name.textContent =
      INVENTORY_ARROWS.find((arrow) => arrow.id === kind)?.name ?? '';
  }
}
