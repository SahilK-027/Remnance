import type { Season } from './seasons';

export type TabActivity =
  | 'walking'
  | 'swimming'
  | 'boating'
  | 'riding'
  | 'gliding';

export type TabStage = 'menu' | 'play' | 'shrine' | 'credits' | 'away';

export interface TabState {
  readonly stage: TabStage;
  readonly activity: TabActivity;
  readonly place: string; // shrine name in a shrine, else empty
  readonly season: Season;
  readonly isNight: boolean;
}

export interface TabScene {
  readonly mover: string; // walks across the strip
  readonly props: readonly string[]; // fixed scenery, one per prop cell
}

export interface TabTitleConfig {
  readonly game: string; // the title on menus
  readonly short: string; // leads every live title
  readonly frameTime: number; // ms between steps of the strip
  readonly cells: number; // strip width in emoji cells
  readonly propCells: readonly number[]; // where scenery stands, from the left
  readonly gap: string; // an empty cell, about one emoji wide
  readonly away: string; // shown while the tab is in the background
  readonly credits: string;
  readonly shrine: string; // before the shrine name
  readonly night: TabScene;
  readonly seasons: Readonly<Record<Season, TabScene>>;
  readonly activities: Readonly<
    Record<Exclude<TabActivity, 'walking'>, TabScene>
  >;
}
