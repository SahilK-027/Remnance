import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type SoundEngine from '../Game/Audio/SoundEngine';
import type Assets from '../Game/Core/Assets';
import type Camera from '../Game/Core/Camera';
import type Physics from '../Game/Core/Physics/Physics';
import type BearEyes from '../Game/Entities/Animals/BearEyes';
import type Player from '../Game/Entities/Player/Player';
import type Yuta from '../Game/Entities/Yuta/Yuta';
import type Save from '../Game/Save/Save';
import type Hud from '../Game/UI/Hud/Hud';
import type Notices from '../Game/UI/Notices/Notices';
import type TalkBox from '../Game/UI/TalkBox/TalkBox';
import type WildFire from '../Game/World/Fire/WildFire';
import type DayNight from '../Game/World/Sky/DayNight';
import type HeightField from '../Game/World/Terrain/HeightField';
import type YutaCamp from '../Game/World/YutaCamp/YutaCamp';
import type { SoundName } from './audio';
import type { FaceName } from './player';

export type YutaClip =
  | 'Sit'
  | 'Rise'
  | 'SitDown'
  | 'Idle'
  | 'Greet'
  | 'Talk'
  | 'Show'
  | 'Thanks'
  | 'Think'
  | 'Nod'
  | 'Tell'
  | 'Surprise'
  | 'Shrug';

export type CampPoint = readonly [number, number, number];

export type YutaState = 'sitting' | 'rising' | 'standing' | 'lowering';

export interface CampSpot {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface CampPlace extends CampSpot {
  readonly y: number;
}

export interface YutaCampConfig {
  readonly at: CampSpot;
  readonly shownWithin: number;
  readonly house: {
    readonly scale: number;
    readonly doors: readonly (readonly [number, number])[];
    readonly navRadius: number;
    readonly clearings: readonly (readonly [number, number])[];
  };
  readonly yuta: CampSpot;
  readonly kuma: CampSpot;
  readonly kumaCalm: number;
  readonly kumaWalk: {
    readonly path: readonly (readonly [number, number])[];
    readonly faces: readonly [number, number];
    readonly speed: number;
    readonly turnRate: number;
    readonly reach: number;
    readonly rise: number;
  };
  readonly fire: {
    readonly x: number;
    readonly z: number;
    readonly size: readonly [number, number];
    readonly lift: number;
    readonly foot: number;
    readonly clear: number;
    readonly navRadius: number;
    readonly shownWithin: number;
    readonly sound: {
      readonly within: number;
      readonly volume: number;
      readonly pitch: number;
      readonly fade: number;
    };
  };
  readonly combs: readonly (readonly [number, number, number, number])[];
  readonly smoke: {
    readonly at: CampPoint;
    readonly size: readonly [number, number];
    readonly color: number;
    readonly shade: number;
    readonly strength: number;
    readonly lean: number;
    readonly maxLean: number;
  };
  readonly bodies: {
    readonly yuta: { readonly radius: number; readonly height: number };
    readonly kuma: { readonly radius: number; readonly height: number };
    readonly fire: { readonly radius: number; readonly height: number };
  };
}

export type YutaFright = 'arrow' | 'fire';

export interface YutaEvents {
  frightened: YutaFright;
}

export interface YutaSetup {
  readonly camp: THREE.Object3D;
  readonly model: GLTF;
  readonly place: CampPlace;
  readonly fire: WildFire;
}

export interface CampKumaEvents {
  spooked: undefined;
}

export interface CampKumaSetup {
  readonly camp: THREE.Object3D;
  readonly model: GLTF;
  readonly place: CampPlace;
  readonly walk: CampWalk;
  readonly heightField: HeightField;
  readonly fire: WildFire;
}

export interface CampWalk {
  readonly path: readonly THREE.Vector3[];
  readonly end: CampPlace;
}

export interface YutaCampSetup {
  readonly scene: THREE.Scene;
  readonly noise: THREE.Texture;
  readonly heightField: HeightField;
  readonly physics: Physics;
}

export interface YutaConfig {
  readonly scale: number;
  readonly stay: number;
  readonly vanishTime: number;
  readonly fade: number;
  readonly shownWithin: number;
  readonly notice: { readonly near: number; readonly far: number };
  readonly talkWithin: number;
  readonly look: {
    readonly within: number;
    readonly yaw: number;
    readonly pitch: number;
    readonly rate: number;
    readonly chestShare: number;
    readonly eyes: number;
  };
  readonly fright: {
    readonly look: number;
    readonly fade: number;
    readonly riseSpeed: number;
    readonly jumpSpeed: number;
    readonly voicePitch: number;
    readonly heardWithin: number;
    readonly lines: Readonly<Record<YutaFright, string>>;
    readonly names: { readonly met: string; readonly stranger: string };
  };
}

export type YutaSceneId =
  | 'first'
  | 'offer'
  | 'later'
  | 'task'
  | 'back'
  | 'hi'
  | 'waiting'
  | 'still'
  | 'give'
  | 'leaving'
  | 'well'
  | 'goodbye';

export type YutaStage = 'new' | 'met' | 'agreed' | 'leaving';

export type YutaTestVisit =
  | 'first'
  | 'undecided'
  | 'short'
  | 'enough'
  | 'lastDay'
  | 'leave';

export type YutaShot = 'over' | 'close' | 'inyo' | 'kuma' | 'wide';

export type TalkerId = 'yuta' | 'inyo';

export interface TalkShot {
  readonly at: CampPoint;
  readonly look: CampPoint;
}

export type HoneyCheck = 'enough' | 'short'; // she has, or lacks, all the honeycombs

export interface TalkLine {
  readonly by?: TalkerId; // Yuta when left out
  readonly text: string;
  readonly clip: YutaClip | null; // null keeps the clip that is playing
  readonly shot: YutaShot;
  readonly cut?: { readonly to: YutaShot; readonly after: number }; // time into the line
  readonly voice?: SoundName; // a short sound as the line starts
  readonly when?: HoneyCheck;
  readonly face?: FaceName; // Inyo's, calm when left out
  readonly callsKuma?: boolean; // he stands up and walks to Inyo
}

export interface TalkChoice {
  readonly label: string;
  readonly to: YutaSceneId | null; // null ends the talk
  readonly when?: HoneyCheck;
}

export interface TalkScene {
  readonly lines: readonly TalkLine[];
  readonly choices: readonly TalkChoice[];
  readonly then?: YutaSceneId; // follows on its own after the last line
  readonly isGift?: boolean; // she hands over the honeycombs
}

export interface YutaTalkConfig {
  readonly names: Readonly<Record<TalkerId, string>>;
  readonly honey: { readonly id: string; readonly need: number };
  readonly inyoAhead: number;
  readonly mountAside: number;
  readonly fade: number;
  readonly shots: Readonly<Record<YutaShot, TalkShot>>;
  readonly scenes: Readonly<Record<YutaSceneId, TalkScene>>;
  readonly opens: Readonly<Record<YutaStage, YutaSceneId>>;
}

export interface YutaTalkSetup {
  readonly box: TalkBox;
  readonly yuta: Yuta;
  readonly camera: Camera;
  readonly heightField: HeightField;
  readonly honey: () => number; // honeycombs in her bag
}

export interface YutaVisitSetup {
  readonly player: Player;
  readonly camp: YutaCamp;
  readonly heightField: HeightField;
  readonly fire: WildFire;
  readonly dayNight: DayNight;
  readonly assets: Assets;
  readonly save: Save;
  readonly sound: SoundEngine;
  readonly camera: Camera;
  readonly bearEyes: BearEyes;
  readonly hud: Hud;
  readonly notices: Notices;
  readonly box: TalkBox;
  readonly honey: () => number; // honeycombs in her bag
  readonly leaveMount: (place: CampPlace) => void; // she gets off to talk
}

export interface YutaVisitEvents {
  given: undefined; // she has handed over the honeycombs
}

export interface YutaTalkEvents {
  kumaCalled: undefined;
  voiced: SoundName;
  faced: FaceName;
  met: undefined; // she has heard his story
  placed: CampPlace;
  agreed: undefined;
  given: undefined;
  ended: undefined;
}

export interface YutaSave {
  readonly hasMet: boolean;
  readonly hasAgreed: boolean; // she is collecting honeycombs
  readonly leaveAt: number | null; // game hours, set once Kuma has joined
  readonly hasLeft: boolean;
}

export interface TalkBoxConfig {
  readonly lettersPerSecond: number;
}

export interface TalkBoxEvents {
  pressed: undefined;
  picked: number; // the choice's index
}
