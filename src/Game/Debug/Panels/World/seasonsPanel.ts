import type { FolderApi } from 'tweakpane';
import { CALENDAR } from '../../../../Config/calendar';
import type World from '../../../World/World';

export function addSeasonsPanel(parent: FolderApi, world: World): void {
  const folder = parent.addFolder({ title: 'Seasons', expanded: false });
  const { calendar, seasons, bloodMoon, aurora } = world;
  const format = (value: number): string => value.toFixed(2);
  const pick = { day: calendar.day };

  folder.addBinding(calendar, 'dateText', { readonly: true, label: 'date' });
  folder.addBinding(calendar, 'season', { readonly: true });
  folder.addBinding(seasons, 'inTransition', { readonly: true });
  folder.addBinding(seasons, 'progress', { readonly: true, format });
  folder
    .addBinding(pick, 'day', {
      min: 1,
      max: calendar.daysPerYear,
      step: 1,
    })
    .on('change', ({ value }) => {
      world.setDay(value);
    });
  folder.addButton({ title: 'Next season' }).on('click', () => {
    world.skipSeason();
    pick.day = calendar.day;
    folder.refresh();
  });

  const events = folder.addFolder({ title: 'Sky events', expanded: false });
  events.addBinding(bloodMoon, 'active', {
    readonly: true,
    label: 'bloodMoon',
  });
  events.addBinding(aurora, 'brightness', { readonly: true, format });
  events.addButton({ title: 'Force Blood Moon' }).on('click', () => {
    bloodMoon.force();
  });
  events.addButton({ title: 'Cancel Blood Moon' }).on('click', () => {
    bloodMoon.cancel();
  });
  events.addButton({ title: 'Force aurora' }).on('click', () => {
    aurora.force();
  });
  events.addButton({ title: 'Cancel aurora' }).on('click', () => {
    aurora.cancel();
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    bloodMoon.cancel();
    aurora.cancel();
    world.setDay(CALENDAR.startDay);
    pick.day = calendar.day;
    folder.refresh();
  });
}
