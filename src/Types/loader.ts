import type * as THREE from 'three';
import type { Font } from 'three/addons/loaders/FontLoader.js';
import type { Season } from './seasons';
import type { ShrineHallName } from './shrines';

export interface LoaderQualityConfig {
  readonly maxDpr: number; // the screen's pixel ratio is capped here
  readonly msaa: boolean;
  readonly leaves: number; // of LOADER_LEAVES, front five always first
  readonly pollen: number;
  readonly flocks: readonly number[]; // birds per flock
  readonly fogs: number; // fog banks, nearest dropped first
  readonly rainLayers: 1 | 2;
  readonly snowLayers: 1 | 2 | 3;
  readonly textDetail: number; // share of the title's curve and bevel segments
}

export interface LoaderSeasonLook {
  readonly hue: number; // 0 to 1, where greens are pulled
  readonly mix: number; // 0 keeps the painted greens
  readonly saturation: number;
  readonly warm: readonly [number, number, number];
  readonly lift: number;
  readonly rain: number;
  readonly snow: number;
}

export type LoaderSeasons = Readonly<Record<Season, LoaderSeasonLook>>;

export interface LoaderLeaf {
  readonly sprite: number;
  readonly x: number; // 0 to 1 of the screen, wraps
  readonly y: number;
  readonly z: number; // px toward the camera
  readonly size: number;
  readonly fall: number; // screens per s
  readonly drift: number; // screens per s
  readonly spin: number;
  readonly phase: number; // rad
  readonly tilt: number; // rad
}

export interface LoaderFog {
  readonly order: number;
  readonly y: number; // 0 top to 1 bottom of the screen
  readonly height: number; // share of the screen
  readonly alpha: number;
  readonly speed: number;
  readonly offset: number;
  readonly tint: readonly [number, number, number];
}

export interface LoaderFoliage {
  readonly width: number; // art px
  readonly height: number;
  readonly isRight: boolean;
  readonly phase: number;
}

export interface LoaderFlock {
  readonly startX: number; // 0 to 1
  readonly height: number; // 0 top to 1 bottom
  readonly direction: 1 | -1;
  readonly speed: number; // crossings per s
  readonly span: number; // px wing span
  readonly haze: number;
}

export interface LoaderLight {
  readonly kind: 'hemisphere' | 'directional';
  readonly color: number;
  readonly ground?: number; // hemisphere only
  readonly intensity: number;
  readonly position?: readonly [number, number, number];
  readonly tinted?: boolean; // takes the shrine tint
}

export interface LoaderTitleConfig {
  readonly sizes: readonly number[]; // glyph size per letter, the last one repeats
  readonly depth: number;
  readonly bevelThickness: number;
  readonly bevelSize: number;
  readonly curveSegments: number;
  readonly bevelSegments: number;
  readonly gap: number; // glyph units between letters
  readonly space: number; // glyph units for a space
  readonly back: number; // glyph units the face sits behind its pivot
  readonly phaseStep: number; // rad of idle bob between letters
  readonly width: number; // layout units the word fills
  readonly centre: readonly [number, number]; // layout units in the 1000 × 500 box
  readonly z: number; // px toward the camera
  readonly cameraDistance: number; // px
  readonly cameraDistancePerHeight: number; // added per px of screen height
  readonly color: number;
  readonly roughness: number;
  readonly emissiveIntensity: number;
  readonly emissivePulse: number;
  readonly lights: readonly LoaderLight[];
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
  sound: boolean; // true when muted
}

export interface MainLoaderArt {
  readonly plate: THREE.Texture;
  readonly foliageLeft: THREE.Texture;
  readonly foliageRight: THREE.Texture;
  readonly leaves: THREE.Texture;
  readonly noise: THREE.Texture;
  readonly wing: ArrayBuffer;
  readonly font: Font;
}

export interface LoaderFrame {
  readonly time: number; // s since the page opened, 0 with reduced motion
  readonly delta: number; // s
  readonly dpr: number;
  readonly hasNewDpr: boolean;
}
