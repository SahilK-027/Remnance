import './buffBar.scss';
import { BUFFS } from '../../../Config/buffs';
import type { BuffChip, BuffId } from '../../../Types/buffs';
import { clock } from '../../Utils/clock';
import { setIcon } from '../../Utils/icons';
import {
  clonePart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './buffBar.html?raw';

export default class BuffBar {
  private readonly element: HTMLElement;
  private readonly stack: HudStack;
  private readonly chips: Map<BuffId, BuffChip>;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'BuffBar');
    this.stack = stack;
    this.chips = new Map();
    stack.add(this.element);
  }

  public add(id: BuffId, time: number, source: string): void {
    const chip = this.chips.get(id) ?? this.createChip(id);
    chip.total = time;
    chip.shown = -1;
    const buff = BUFFS.list[id];
    chip.element.dataset.tip = `${buff.name}: ${buff.effect}\nFrom ${source}`;
    BuffBar.replay(chip.element, 'pop');
    this.stack.setVisible(this.element, true);
  }

  public remove(id: BuffId): void {
    this.chips.get(id)?.element.remove();
    this.chips.delete(id);
    if (this.chips.size === 0) this.stack.setVisible(this.element, false);
  }

  public clear(): void {
    for (const id of [...this.chips.keys()]) this.remove(id);
  }

  public flash(id: BuffId): void {
    const chip = this.chips.get(id);
    if (chip) BuffBar.replay(chip.element, 'flash');
  }

  public update(
    active: ReadonlyMap<BuffId, number>,
    inUse: ReadonlySet<BuffId>,
  ): void {
    for (const [id, chip] of this.chips) {
      const left = active.get(id) ?? 0;
      chip.element.classList.toggle('using', inUse.has(id));
      chip.bar.style.strokeDashoffset = String(
        100 * (1 - Math.min(1, left / chip.total)),
      );
      chip.element.classList.toggle('warn', left <= BUFFS.warnTime);
      const seconds = Math.ceil(left);
      if (seconds === chip.shown) continue;
      chip.shown = seconds;
      chip.time.textContent = clock(seconds);
    }
  }

  public destroy(): void {
    this.element.remove();
  }

  private createChip(id: BuffId): BuffChip {
    const element = clonePart(this.element, 'chip', 'BuffBar');
    const buff = BUFFS.list[id];
    element.style.setProperty('--tint', buff.color);
    setIcon(templatePart(element, 'use', SVGUseElement, 'BuffBar'), buff.icon);
    const chip: BuffChip = {
      element,
      bar: templatePart(element, '.buff-chip-bar', SVGElement, 'BuffBar'),
      time: templatePart(element, '.buff-chip-time', HTMLElement, 'BuffBar'),
      total: 1,
      shown: -1,
    };
    this.chips.set(id, chip);
    this.element.append(element);
    return chip;
  }

  private static replay(element: Element, name: string): void {
    element.classList.remove(name);
    requestAnimationFrame(() => {
      element.classList.add(name);
    });
  }
}
