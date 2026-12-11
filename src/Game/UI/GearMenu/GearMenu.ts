import './gearMenu.scss';
import { NOTICES } from '../../../Config/hud';
import { KEY_BINDINGS } from '../../../Config/input';
import { GEAR_MENU } from '../../../Config/systemMenu';
import type { GearItem, GearMenuEvents } from '../../../Types/systemMenu';
import EventEmitter from '../../Core/EventEmitter';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './gearMenu.html?raw';

export default class GearMenu {
  private static readonly ARC = 90; // deg the fan spans, straight up to straight right
  private static readonly STAGGER = 0.06; // s between two items unfolding

  private readonly element: HTMLElement;
  private readonly gear: HTMLButtonElement;
  private closeTimer: number; // setTimeout id, 0 while folded

  public readonly events: EventEmitter<GearMenuEvents>;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'GearMenu');
    const gear = this.element.querySelector('.gear-menu-gear');
    const gearUse = this.element.querySelector('.gear-menu-gear-use');
    if (!(gear instanceof HTMLButtonElement) || !gearUse) {
      throw new Error('GearMenu template is missing parts');
    }
    this.gear = gear;
    gearUse.setAttribute('href', `${NOTICES.iconSheet}#gear`);
    this.closeTimer = 0;
    this.events = new EventEmitter();
    this.setItems();
    this.setListeners();
    stack.add(this.element);
    stack.setVisible(this.element, true);
  }

  public setDot(target: GearItem['target'], isOn: boolean): void {
    this.gear.classList.toggle('has-new', isOn);
    this.element
      .querySelector(`.gear-menu-disc[data-target="${target}"]`)
      ?.classList.toggle('has-new', isOn);
  }

  public destroy(): void {
    window.clearTimeout(this.closeTimer);
    this.element.removeEventListener('click', this.onClick);
    this.element.removeEventListener('pointermove', this.onHover);
    this.events.destroy();
    this.element.remove();
  }

  private setItems(): void {
    const host = this.element.querySelector('.gear-menu-items');
    const itemTemplate = this.element.querySelector('.gear-menu-item');
    if (!host || !(itemTemplate instanceof HTMLTemplateElement)) {
      throw new Error('GearMenu template is missing parts');
    }
    const last = GEAR_MENU.items.length - 1;
    host.replaceChildren(
      ...GEAR_MENU.items.map((item, index) =>
        GearMenu.item(itemTemplate, item, index, last),
      ),
    );
  }

  private setListeners(): void {
    this.element.addEventListener('click', this.onClick);
    this.element.addEventListener('pointermove', this.onHover);
  }

  private setOpen(open: boolean): void {
    window.clearTimeout(this.closeTimer);
    this.closeTimer = 0;
    this.element.classList.toggle('open', open);
    if (open) {
      this.closeTimer = window.setTimeout(() => {
        this.setOpen(false);
      }, GEAR_MENU.closeAfter * 1000);
    }
  }

  private readonly onClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const disc = event.target.closest<HTMLElement>('[data-target]');
    if (disc) {
      const item = GEAR_MENU.items.find(
        (entry) => entry.target === disc.dataset.target,
      );
      disc.blur();
      this.setOpen(false);
      if (item) this.events.emit('picked', item.target);
      return;
    }
    if (event.target.closest('.gear-menu-gear')) {
      this.gear.blur();
      this.setOpen(!this.element.classList.contains('open'));
    }
  };

  private readonly onHover = (): void => {
    if (this.element.classList.contains('open')) this.setOpen(true);
  };

  private static item(
    itemTemplate: HTMLTemplateElement,
    item: GearItem,
    index: number,
    last: number,
  ): HTMLElement {
    const spoke = itemTemplate.content.firstElementChild?.cloneNode(true);
    if (!(spoke instanceof HTMLElement)) {
      throw new Error('GearMenu item template has no element');
    }
    const disc = spoke.querySelector<HTMLElement>('.gear-menu-disc');
    const use = spoke.querySelector('.gear-menu-use');
    const key = spoke.querySelector('.gear-menu-key');
    const label = spoke.querySelector('.gear-menu-label');
    if (!disc || !use || !key || !label) {
      throw new Error('GearMenu item template is missing parts');
    }
    disc.dataset.target = item.target;
    use.setAttribute('href', `${NOTICES.iconSheet}#${item.icon}`);
    key.textContent = keyLabel(KEY_BINDINGS[item.action][0]);
    label.textContent = item.label;
    const angle = last > 0 ? (index / last) * GearMenu.ARC : 0;
    spoke.style.setProperty('--angle', `${String(angle)}deg`);
    spoke.style.setProperty(
      '--delay-in',
      `${String(index * GearMenu.STAGGER)}s`,
    );
    spoke.style.setProperty(
      '--delay-out',
      `${String((last - index) * GearMenu.STAGGER)}s`,
    );
    return spoke;
  }
}
