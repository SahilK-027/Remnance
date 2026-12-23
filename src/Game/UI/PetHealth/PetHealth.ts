import './petHealth.scss';
import { PET_HEALTH } from '../../../Config/hud';
import type { FighterId, PetHealthView } from '../../../Types/hud';
import {
  cloneSvgPart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './petHealth.html?raw';

export default class PetHealth {
  private readonly element: HTMLElement;
  private readonly picture: HTMLImageElement;
  private readonly name: HTMLElement;
  private readonly row: HTMLElement;
  private readonly stack: HudStack;
  private hearts: SVGSVGElement[]; // one for each bite the pet can take
  private shownId: FighterId | null;
  private shownHealth: number;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'PetHealth');
    this.picture = templatePart(
      this.element,
      '.pet-health-picture',
      HTMLImageElement,
      'PetHealth',
    );
    this.name = this.part('.pet-health-name');
    this.row = this.part('.pet-health-hearts');
    this.stack = stack;
    this.hearts = [];
    this.shownId = null;
    this.shownHealth = 0;
    stack.add(this.element);
  }

  public update(view: PetHealthView | null): void {
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    const isNew = view.id !== this.shownId;
    if (isNew) this.swap(view);
    if (!isNew && view.health === this.shownHealth) return;
    const isBitten = !isNew && view.health < this.shownHealth;
    this.shownHealth = view.health;
    for (const [index, heart] of this.hearts.entries())
      heart.classList.toggle('is-lost', index >= view.health);
    this.element.classList.toggle('is-low', view.health === 1);
    this.element.classList.toggle('is-down', view.health === 0);
    if (isBitten) this.shake();
  }

  public destroy(): void {
    this.element.remove();
  }

  private swap({ id, most }: PetHealthView): void {
    const { name, icon } = PET_HEALTH[id];
    this.shownId = id;
    this.name.textContent = name;
    this.picture.src = icon;
    this.hearts = Array.from({ length: most }, () =>
      cloneSvgPart(this.element, 'heart', 'PetHealth'),
    );
    this.row.replaceChildren(...this.hearts);
  }

  private shake(): void {
    this.element.classList.remove('is-hit');
    requestAnimationFrame(() => {
      this.element.classList.add('is-hit');
    });
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, 'PetHealth');
  }
}
