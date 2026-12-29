import './loaderScene.scss';
import { LOADER_ART } from '../../../Config/loader';
import type { Season } from '../../../Types/seasons';
import { elementFromTemplate } from '../../Utils/template';
import template from './loaderScene.html?raw';

export default class LoaderScene {
  private seasonValue: Season;

  public readonly element: HTMLElement;

  public constructor(season: Season) {
    this.element = elementFromTemplate(template, 'LoaderScene');
    this.seasonValue = season;
  }

  public get season(): Season {
    return this.seasonValue;
  }

  public async show(season: Season): Promise<void> {
    this.seasonValue = season;
    const paths = LoaderScene.pathsOf(season);
    const pictures = [...paths.values()].map((path) => {
      const picture = new Image();
      picture.src = path;
      return picture;
    });
    await Promise.allSettled(pictures.map((picture) => picture.decode()));
    if (season !== this.seasonValue) return;
    this.element.dataset.season = season;
    for (const [name, path] of paths) {
      this.element.style.setProperty(`--${name}`, `url("${path}")`);
    }
  }

  private static pathsOf(season: Season): ReadonlyMap<string, string> {
    const { base, seasonal, shared, weather } = LOADER_ART;
    const paths = new Map<string, string>();
    for (const [name, file] of Object.entries(seasonal)) {
      paths.set(name, `${base}${file}_${season}.webp`);
    }
    for (const name of shared) paths.set(name, `${base}${name}.webp`);
    const fall = weather[season];
    if (fall) paths.set('weather', `${base}${fall}.webp`);
    return paths;
  }
}
