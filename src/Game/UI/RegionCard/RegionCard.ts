import './regionCard.scss';
import { REGION_CARD } from '../../../Config/hud';
import { elementFromTemplate } from '../../Utils/template';
import template from './regionCard.html?raw';

export default class RegionCard {
  private readonly name: HTMLElement;
  private readonly lore: HTMLElement;

  public readonly element: HTMLElement;

  public constructor() {
    this.element = elementFromTemplate(template, 'RegionCard');
    const name = this.element.querySelector<HTMLElement>('.region-card-name');
    const lore = this.element.querySelector<HTMLElement>('.region-card-lore');
    if (!name || !lore) throw new Error('RegionCard template is missing parts');
    this.name = name;
    this.lore = lore;
  }

  public set(region: number, isFirst: boolean): void {
    this.name.textContent = REGION_CARD.titles[region] ?? '';
    this.lore.textContent = isFirst ? (REGION_CARD.lore[region] ?? '') : '';
    this.element.classList.toggle('short', !isFirst);
  }
}
