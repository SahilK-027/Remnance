import './placeTitle.scss';
import type { TitleRequest } from '../../../Types/hud';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import template from './placeTitle.html?raw';

export default class PlaceTitle {
  private readonly name: HTMLElement;
  private readonly sub: HTMLElement;

  public readonly element: HTMLElement;

  public constructor() {
    this.element = elementFromTemplate(template, 'PlaceTitle');
    this.name = this.part('.place-title-name');
    this.sub = this.part('.place-title-sub');
  }

  public set(request: TitleRequest): void {
    this.name.textContent = request.title;
    this.sub.textContent = request.sub ?? '';
    this.element.classList.toggle('message', request.isMessage ?? false);
    this.element.classList.remove('leaving');
  }

  public leave(): void {
    this.element.classList.add('leaving');
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, 'PlaceTitle');
  }
}
