import { NOTICES } from '../../Config/hud';

export function iconHref(id: string): string {
  return `${NOTICES.iconSheet}#${id}`;
}

export function setIcon(use: SVGUseElement, id: string): void {
  use.setAttribute('href', iconHref(id));
}

export function linkIcons(root: ParentNode): void {
  for (const use of root.querySelectorAll<SVGUseElement>('use[data-icon]')) {
    setIcon(use, use.dataset.icon ?? '');
  }
  for (const template of root.querySelectorAll('template')) {
    linkIcons(template.content);
  }
}
