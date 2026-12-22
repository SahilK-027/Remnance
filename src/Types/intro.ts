import type * as THREE from 'three';

export type WeatherKind =
  | 'petals'
  | 'leaves'
  | 'snow'
  | 'rain'
  | 'motes'
  | 'fireflies';

export interface IntroPalette {
  readonly top: string;
  readonly bottom: string;
  readonly fog: string;
  readonly glow: string;
  readonly glowAt: readonly [number, number]; // sun position, 0 to 1 across and up the screen
  readonly glowStrength: number;
  readonly shafts: number;
  readonly sun: number;
  readonly fogAmount: number;
  readonly veil: number; // dark mist over the picture, 0 to 1
  readonly veilTo: number | null; // veil the scene ramps to, null keeps it
  readonly ink: string;
}

export interface IntroScene {
  readonly art: string;
  readonly duration: number;
  readonly minDuration: number;
  readonly pan: number; // px the nearest layer travels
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
  readonly clips: readonly (readonly [number, number])[]; // s in the soundtrack, one per line in order
  readonly timing: IntroTimingConfig;
  readonly paletteFade: number;
  readonly sceneFade: number;
  readonly endFade: number;
  readonly startTimeout: number; // s before the picture runs without sound
}

export interface TimedLine {
  readonly start: number;
  readonly text: string;
  readonly length: number;
}

export interface IntroEvents {
  finished: undefined;
}

export interface SkyState {
  readonly top: THREE.Color;
  readonly bottom: THREE.Color;
  readonly fog: THREE.Color;
  readonly glow: THREE.Color;
  readonly ink: THREE.Color;
  readonly glowAt: THREE.Vector2;
  glowStrength: number;
  shafts: number;
  sun: number;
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
  readonly scene: IntroScene;
  readonly lines: readonly TimedLine[];
  readonly duration: number;
  readonly start: number;
}
