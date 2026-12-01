import type { FolderApi } from 'tweakpane';
import type Weather from '../../../World/Weather/Weather';
import type World from '../../../World/World';

export function addWeatherPanel(
  parent: FolderApi,
  world: World,
  weather: Weather,
): void {
  const folder = parent.addFolder({ title: 'Weather', expanded: false });
  const { rain, snowfall, rainbow, lightning, mist, leaves } = weather;
  const format = (value: number): string => value.toFixed(2);
  const whole = (value: number): string => value.toFixed(0);

  folder.addBinding(weather, 'season', { readonly: true });
  folder.addBinding(weather, 'ice', { readonly: true, format });

  const rainFolder = folder.addFolder({ title: 'Rain', expanded: false });
  rainFolder.addBinding(rain, 'falling', { readonly: true });
  rainFolder.addBinding(rain, 'count', { readonly: true, format: whole });
  rainFolder.addBinding(rain, 'untilNext', { readonly: true, format });
  rainFolder.addBinding(rain, 'elapsed', { readonly: true, format });
  rainFolder.addBinding(rain, 'duration', { readonly: true, format });
  rainFolder.addButton({ title: 'Start' }).on('click', () => {
    rain.start();
  });
  rainFolder.addButton({ title: 'Stop' }).on('click', () => {
    rain.stop();
  });

  const snowFolder = folder.addFolder({ title: 'Snowfall', expanded: false });
  snowFolder.addBinding(snowfall, 'falling', { readonly: true });
  snowFolder.addBinding(snowfall, 'count', { readonly: true, format: whole });
  snowFolder.addBinding(snowfall, 'untilNext', { readonly: true, format });
  snowFolder.addButton({ title: 'Start' }).on('click', () => {
    snowfall.start();
  });
  snowFolder.addButton({ title: 'Stop' }).on('click', () => {
    snowfall.stop();
  });

  const rainbowFolder = folder.addFolder({ title: 'Rainbow', expanded: false });
  rainbowFolder.addBinding(rainbow, 'active', { readonly: true });
  rainbowFolder.addBinding(rainbow, 'opacity', { readonly: true, format });
  rainbowFolder.addBinding(rainbow, 'count', { readonly: true, format: whole });
  rainbowFolder.addButton({ title: 'Show' }).on('click', () => {
    weather.forceRainbow();
  });
  rainbowFolder.addButton({ title: 'Hide' }).on('click', () => {
    rainbow.stop();
  });

  const lightningFolder = folder.addFolder({
    title: 'Lightning',
    expanded: false,
  });
  lightningFolder.addBinding(lightning, 'enabled', { readonly: true });
  lightningFolder.addBinding(lightning, 'untilNext', {
    readonly: true,
    format,
  });
  lightningFolder.addButton({ title: 'Strike' }).on('click', () => {
    weather.forceStrike();
  });

  const mistFolder = folder.addFolder({ title: 'Mist', expanded: false });
  mistFolder.addBinding(mist, 'opacity', { readonly: true, format });
  mistFolder.addBinding(mist, 'activeCount', { readonly: true, format: whole });
  mistFolder.addBinding(mist, 'radius', { readonly: true, format: whole });

  const leavesFolder = folder.addFolder({
    title: 'Falling leaves',
    expanded: false,
  });
  leavesFolder.addBinding(leaves, 'count', { readonly: true, format: whole });
  leavesFolder.addBinding(leaves, 'targetCount', {
    readonly: true,
    format: whole,
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    rain.stop();
    snowfall.stop();
    rainbow.stop();
    rainbow.count = 0;
    world.applySeasonNow();
    folder.refresh();
  });
}
