import './badgeArt.scss';
import './levelBadge.scss';
import { badgeAt, dressBadge, nextBadgeAt } from '../../Utils/gameProgress';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import template from './levelBadge.html?raw';

export default class LevelBadge {
  private readonly element: HTMLElement;
  private readonly number: HTMLElement;
  private readonly nextArt: HTMLImageElement; // loads the next badge early, so a level-up never waits for it
  private readonly onPress: () => void;

  public constructor(host: HTMLElement, onPress: () => void) {
    this.element = elementFromTemplate(template, 'LevelBadge');
    this.number = templatePart(
      this.element,
      '.level-badge-number',
      HTMLElement,
      'LevelBadge',
    );
    this.nextArt = new Image();
    this.onPress = onPress;
    this.element.addEventListener('click', this.onClick);
    this.show(0);
    host.append(this.element);
  }

  public show(level: number): void {
    dressBadge(this.element, badgeAt(level));
    this.number.textContent = String(level);
    this.number.classList.toggle('long', level > 99);
    const next = nextBadgeAt(level);
    if (next) this.nextArt.src = next.art;
  }

  public bump(): void {
    this.element.classList.remove('bump');
    requestAnimationFrame(() => {
      this.element.classList.add('bump');
    });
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
