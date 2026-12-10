import type * as THREE from 'three';

export type WeatherKind =
  | 'petals'
  | 'leaves'
  | 'snow'
  | 'rain'
  | 'motes'
  | 'fireflies';

export interface IntroPalette {
  readonly top: string; // sky colour at the top
  readonly bottom: string; // sky colour at the horizon
  readonly fog: string; // far layers fade into this
  readonly glow: string; // sun, lanterns, runes
  readonly glowAt: readonly [number, number]; // sun position, 0 to 1 across and up the screen
  readonly glowStrength: number;
  readonly shafts: number; // light beam strength
  readonly sun: number; // 1 draws the sun disc
  readonly fogAmount: number;
  readonly veil: number; // dark mist over the picture, 0 to 1
  readonly veilTo: number | null; // veil the scene ramps to, null keeps it
  readonly ink: string; // nearest silhouette colour
}

export interface IntroScene {
  readonly art: string;
  readonly duration: number; // s, before the narration sets it
  readonly minDuration: number; // s
  readonly pan: number; // px the nearest layer travels
  readonly weather: WeatherKind | null;
  readonly tint: string | null; // blossom or autumn colour for tinted crowns
  readonly isCreeping: boolean; // the curse flows in from the edges
  readonly palette: IntroPalette;
  readonly lines: readonly string[];
}

export interface IntroTimingConfig {
  readonly lead: number; // s before a scene's first line
  readonly minGap: number; // s between lines at least
  readonly tail: number; // s a scene holds after its last line
  readonly lastTail: number; // s the final scene holds
}

export interface IntroConfig {
  readonly soundtrack: string;
  readonly volume: number;
  readonly scenes: readonly IntroScene[];
  readonly clips: readonly (readonly [number, number])[]; // s in the soundtrack, one per line in order
  readonly timing: IntroTimingConfig;
  readonly paletteFade: number; // s
  readonly sceneFade: number; // s
  readonly endFade: number; // s
  readonly startTimeout: number; // s before the picture runs without sound
}

export interface TimedLine {
  readonly start: number; // s into the scene
  readonly text: string;
  readonly length: number; // s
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
  creep: number; // 0 clear to 1 the curse covers everything
}

export interface WeatherParticle {
  x: number;
  y: number;
  speedX: number; // px/s
  speedY: number; // px/s
  size: number; // px
  alpha: number;
  spin: number; // rad
  spinSpeed: number; // rad/s
  phase: number; // rad, twinkle offset
  color: string;
}

export interface TimedScene {
  readonly scene: IntroScene;
  readonly lines: readonly TimedLine[];
  readonly duration: number; // s, set by the narration
  readonly start: number; // s into the intro
}
