import type * as THREE from 'three';

export type WeatherKind = 'petals' | 'leaves' | 'snow' | 'motes' | 'fireflies';

export interface IntroPalette {
  readonly top: string;
  readonly bottom: string;
  readonly fog: string;
  readonly glow: string;
  readonly fogAmount: number;
  readonly veil: number; // dark mist over the picture, 0 to 1
  readonly veilTo: number | null; // veil the scene ramps to, null keeps it
  readonly ink: string;
}

export interface IntroScene {
  readonly art: string;
  readonly duration: number;
  readonly minDuration: number;
  readonly pan: number; // px the nearest layer travels, 0 keeps the whole picture still
  readonly weather: WeatherKind | null;
  readonly tint: string | null;
  readonly isCreeping: boolean; // the curse flows in from the edges
  readonly palette: IntroPalette;
  readonly lines: readonly string[];
}

export interface IntroTimingConfig {
  readonly lead: number;
  readonly minGap: number;
  readonly tail: number;
  readonly lastTail: number;
}

export interface IntroConfig {
  readonly soundtrack: string;
  readonly volume: number;
  readonly scenes: readonly IntroScene[];
  readonly arrival: readonly (readonly string[])[]; // spoken over the boat ride, one group per shot
  readonly clips: readonly (readonly [number, number])[]; // time in the soundtrack, one per line in order
  readonly timing: IntroTimingConfig;
  readonly paletteFade: number;
  readonly endFade: number;
  readonly startTimeout: number; // time before the picture runs without sound
}

export interface TimedLine {
  readonly start: number;
  readonly text: string;
  readonly length: number;
}

export interface IntroEvents {
  started: undefined;
  arriving: undefined; // the paintings give way to the island
  fading: undefined;
  finished: undefined;
}

export interface SkyState {
  readonly top: THREE.Color;
  readonly bottom: THREE.Color;
  readonly fog: THREE.Color;
  readonly glow: THREE.Color;
  readonly ink: THREE.Color;
  fogAmount: number;
  veil: number;
  creep: number;
}

export interface WeatherParticle {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  size: number;
  alpha: number;
  spin: number;
  spinSpeed: number;
  phase: number;
  color: string;
}

export interface TimedScene {
  readonly scene: IntroScene | null; // null shows the island itself
  readonly lines: readonly TimedLine[];
  readonly duration: number;
  readonly start: number;
}
