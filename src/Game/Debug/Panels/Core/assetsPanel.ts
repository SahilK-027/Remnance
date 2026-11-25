import type { FolderApi } from 'tweakpane';
import type Assets from '../../../Core/Assets';

export function addAssetsPanel(parent: FolderApi, assets: Assets): void {
  const folder = parent.addFolder({ title: 'Assets', expanded: false });

  folder.addBinding(assets, 'loadedCount', { readonly: true });
  folder.addBinding(assets, 'requestedCount', { readonly: true });
}
