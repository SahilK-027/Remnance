import './banner.scss';
import { NOTICES } from '../../../Config/hud';
import type { BannerRequest } from '../../../Types/hud';
import { elementFromTemplate } from '../../Utils/template';
import template from './banner.html?raw';

export default class Banner {
  private readonly kicker: HTMLElement;
  private readonly title: HTMLElement;
  private readonly sub: HTMLElement;

  public readonly element: HTMLElement;

  public constructor() {
    this.element = elementFromTemplate(template, 'Banner');
    this.kicker = this.part('.banner-kicker');
    this.title = this.part('.banner-title');
    this.sub = this.part('.banner-sub');
  }

  public set(request: BannerRequest): void {
    this.kicker.textContent = request.kicker ?? '';
    this.title.textContent = request.title;
    this.sub.textContent = request.sub ?? '';
    this.element.style.setProperty(
      '--accent',
      (request.accent ?? NOTICES.bannerAccent).join(', '),
    );
  }

  private part(selector: string): HTMLElement {
    const found = this.element.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`Banner template has no ${selector}`);
    return found;
  }
}
