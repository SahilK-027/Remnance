import type { FolderApi } from 'tweakpane';
import type MainLoader from '../../../UI/MainLoader/MainLoader';
import { addLoaderPanel } from './loaderPanel';

export function addUiPanels(parent: FolderApi, loader: MainLoader): FolderApi {
  const folder = parent.addFolder({ title: 'UI', expanded: false });
  addLoaderPanel(folder, loader);
  return folder;
}
