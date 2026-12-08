import type { FolderApi } from 'tweakpane';
import { CALENDAR } from '../../../../Config/calendar';
import type { Season } from '../../../../Types/seasons';
import type MainLoader from '../../../UI/MainLoader/MainLoader';

export function addLoaderPanel(parent: FolderApi, loader: MainLoader): void {
  const folder = parent.addFolder({ title: 'Loader', expanded: false });
  const start = loader.season;
  const params = { season: start };
  const options = Object.fromEntries(
    CALENDAR.seasons.map((season) => [season, season]),
  ) as Record<string, Season>;
  folder.addBinding(params, 'season', { options }).on('change', ({ value }) => {
    loader.season = value;
  });
  folder.addButton({ title: 'Reset' }).on('click', () => {
    params.season = start;
    loader.season = start;
    folder.refresh();
  });
}
