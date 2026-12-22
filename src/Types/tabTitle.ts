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
  readonly place: string;
  readonly season: Season;
  readonly isNight: boolean;
}

export interface TabScene {
  readonly mover: string;
  readonly props: readonly string[];
}

export interface TabTitleConfig {
  readonly game: string;
  readonly short: string;
  readonly frameTime: number; // ms between steps of the strip
  readonly cells: number;
  readonly propCells: readonly number[];
  readonly gap: string;
  readonly away: string;
  readonly credits: string;
  readonly shrine: string;
  readonly night: TabScene;
  readonly seasons: Readonly<Record<Season, TabScene>>;
  readonly activities: Readonly<
    Record<Exclude<TabActivity, 'walking'>, TabScene>
  >;
}
