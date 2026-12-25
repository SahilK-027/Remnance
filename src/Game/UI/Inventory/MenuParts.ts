import { setIcon } from '../../Utils/icons';
import {
  clonePart,
  cloneParts,
  cloneSvgPart,
  templatePart,
} from '../../Utils/template';

export default class MenuParts {
  private static readonly NAME = 'InventoryMenu';

  private readonly name: HTMLElement;
  private readonly tags: HTMLElement;
  private readonly state: HTMLElement;

  public readonly root: HTMLElement;
  public readonly list: HTMLElement;
  public readonly detail: HTMLElement;
  public readonly view: HTMLElement;
  public readonly strip: HTMLElement;
  public readonly total: HTMLElement;
  public readonly heading: HTMLElement;

  public constructor(root: HTMLElement) {
    this.root = root;
    this.list = this.find(root, '.inventory-list');
    this.detail = this.find(root, '.inventory-detail');
    this.view = this.find(root, '.inventory-view');
    this.strip = this.find(root, '.inventory-strip');
    this.total = this.find(root, '.inventory-total');
    this.heading = this.find(root, '.inventory-heading b');
    this.name = this.find(root, '.inventory-name');
    this.tags = this.find(root, '.inventory-head-tags');
    this.state = this.find(root, '.inventory-head-state');
  }

  public clone(part: string): HTMLElement {
    return clonePart(this.root, part, MenuParts.NAME);
  }

  public svg(part: string): SVGSVGElement {
    return cloneSvgPart(this.root, part, MenuParts.NAME);
  }

  public fragment(part: string): DocumentFragment {
    return cloneParts(this.root, part, MenuParts.NAME);
  }

  public find(scope: ParentNode, selector: string): HTMLElement {
    return templatePart(scope, selector, HTMLElement, MenuParts.NAME);
  }

  public text(scope: ParentNode, selector: string, text: string): HTMLElement {
    const element = this.find(scope, selector);
    element.textContent = text;
    return element;
  }

  public setUse(scope: ParentNode, id: string): void {
    const use = scope.querySelector('use');
    if (use instanceof SVGUseElement) setIcon(use, id);
  }

  public load(
    host: HTMLElement,
    image: HTMLImageElement,
    source: string,
  ): void {
    image.src = source;
    if (image.complete) {
      host.classList.remove('loading');
      return;
    }
    const finish = (): void => {
      host.classList.remove('loading');
    };
    host.classList.add('loading');
    image.addEventListener('load', finish, { once: true });
    image.addEventListener('error', finish, { once: true });
  }

  public markDone(card: HTMLElement): void {
    const tick = this.svg('state');
    tick.classList.add('inventory-card-tick');
    this.setUse(tick, 'tick');
    card.classList.add('done');
    card.append(tick);
  }

  public tagsOf(words: readonly string[]): HTMLElement[] {
    return words.map((word) => {
      const tag = this.clone('tag');
      tag.textContent = word;
      return tag;
    });
  }

  public fillState(
    target: HTMLElement,
    text: string,
    icon: string | null,
    isLocked: boolean,
  ): void {
    target.classList.toggle('show', text !== '');
    target.classList.toggle('locked', isLocked);
    const parts: Node[] = [];
    if (icon) {
      const glyph = this.svg('state');
      this.setUse(glyph, icon);
      parts.push(glyph);
    }
    if (text) parts.push(document.createTextNode(text));
    target.replaceChildren(...parts);
  }

  public setHead(
    name: string,
    tags: readonly string[],
    state = '',
    icon: string | null = null,
    isLocked = false,
  ): void {
    this.name.textContent = name;
    this.tags.replaceChildren(...this.tagsOf(tags));
    this.fillState(this.state, state, icon, isLocked);
  }

  public setTotal(label: string, count: number, of: number): void {
    const value = document.createElement('b');
    value.textContent = String(count);
    this.total.replaceChildren(label, value, `/ ${String(of)}`);
  }

  public gem(label: string): HTMLElement {
    const gem = this.clone('gem');
    gem.textContent = label;
    return gem;
  }

  public button(
    label: string,
    action: string,
    key: string | null,
    isDisabled = false,
    isGhost = false,
  ): HTMLElement {
    const button = this.clone('button');
    button.dataset.act = action;
    this.text(button, '.inventory-button-label', label);
    if (key) button.append(this.gem(key));
    if (button instanceof HTMLButtonElement) button.disabled = isDisabled;
    button.classList.toggle('ghost', isGhost);
    return button;
  }
}
