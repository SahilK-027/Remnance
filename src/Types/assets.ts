import type * as THREE from 'three';
import type { Font } from 'three/addons/loaders/FontLoader.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { ASSETS } from '../Config/assets';

export interface AssetTypes {
  readonly model: GLTF;
  readonly texture: THREE.Texture;
  readonly cubeTexture: THREE.CubeTexture;
  readonly binary: ArrayBuffer;
  readonly image: ImageBitmap;
  readonly font: Font;
}

export type AssetKind = keyof AssetTypes;

export interface AssetSource {
  readonly kind: AssetKind;
  readonly path: string; // cube textures: prefix, the loader adds _px.webp and the other faces
  readonly colorSpace?: THREE.ColorSpace;
  readonly flipY?: boolean; // true for textures on plain geometry, glTF ones are not flipped
  readonly repeat?: boolean; // tiles past 0 to 1 instead of clamping
  readonly mirror?: boolean; // tiles flipped each time, so opposite edges never bleed into each other
}

export type AssetId = keyof typeof ASSETS;

export type LateGroup =
  | 'stick'
  | 'food'
  | 'camp'
  | 'sword'
  | 'mavi'
  | 'shio'
  | 'reva'
  | 'rings'
  | 'horo'
  | 'kuma'
  | 'eagles'
  | 'bonkies';

export type AssetOf<Id extends AssetId> =
  AssetTypes[(typeof ASSETS)[Id]['kind']];

export interface AssetProgress {
  readonly loaded: number;
  readonly total: number;
}

export interface AssetEvents {
  progress: AssetProgress;
}
