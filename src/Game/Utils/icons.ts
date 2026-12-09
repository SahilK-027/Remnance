import { NOTICES } from '../../Config/hud';

export function linkIcons(root: ParentNode): void {
  for (const use of root.querySelectorAll<SVGUseElement>('use[data-icon]')) {
    use.setAttribute('href', `${NOTICES.iconSheet}#${use.dataset.icon ?? ''}`);
  }
}
