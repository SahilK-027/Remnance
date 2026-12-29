import type { Season } from './seasons';
import type { ShrineHallName } from './shrines';

export interface LoaderArt {
  readonly base: string;
  readonly seasonal: Readonly<Record<string, string>>; // CSS variable to file, one file per season
  readonly shared: readonly string[];
  readonly weather: Readonly<Record<Season, string | null>>;
}

export interface ShrineLoaderEntry {
  readonly name: string;
  readonly trial: string;
  readonly tint: readonly [number, number, number]; // 0 to 255
  readonly tips: readonly string[];
}

export type ShrineLoaderEntries = Readonly<
  Record<ShrineHallName, ShrineLoaderEntry>
>;

export interface LoaderEvents {
  begin: undefined;
  sound: boolean;
}

export type LoadingStep = 'shaders' | 'draw' | 'maps' | 'outfits' | 'food';
