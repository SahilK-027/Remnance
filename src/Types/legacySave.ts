import type { LessonId } from './lessons';
import type { WolfCoat } from './wolves';

export interface LegacySaveKeys {
  readonly regions: string;
  readonly player: string;
  readonly boat: string;
  readonly vitals: string;
  readonly time: string;
  readonly inventory: string;
  readonly loadout: string;
  readonly skins: string;
  readonly wolves: string;
  readonly hunts: string;
  readonly markers: string;
  readonly trail: string;
  readonly regionCards: string;
  readonly routesSeen: string;
  readonly tracked: string;
  readonly settings: string;
  readonly introSeen: string;
  readonly endingSeen: string;
  readonly torch: string;
}

export interface LegacySaveConfig {
  readonly keys: LegacySaveKeys;
  readonly progressKeys: readonly string[]; // any of these present means a returning player
  readonly qualityTiers: Readonly<
    Partial<Record<string, 'low' | 'medium' | 'high' | 'ultra'>>
  >;
  readonly chosenQualityMark: number; // qv value of a quality the player picked, not the detected one
  readonly foliage: readonly ('near' | 'normal' | 'far' | 'veryFar')[];
  readonly defaultSkin: string;
  readonly boatSpawn: string; // mooring the boat was saved against, the same spot as BOAT.position
  readonly gear: readonly ('bow' | 'glider')[];
  readonly seenMark: string;
  readonly torchOff: string;
  readonly newLessons: readonly LessonId[];
}

export interface LegacySettings {
  readonly quality: string;
  readonly qv: number;
  readonly qpicked: boolean;
  readonly foliage: string;
  readonly minimap: string;
}

export interface LegacySeasonRun {
  readonly name: string | null;
  readonly days: number;
}

export interface LegacyTime {
  readonly hour: number;
  readonly dayCount: number;
  readonly day: number;
  readonly year: number;
  readonly lastBloodMoonDay: number;
  readonly extra: { readonly season?: LegacySeasonRun };
}

export interface LegacyPlayer {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotation: number;
  readonly inBoat: boolean;
  readonly camAzimuth: number;
  readonly camPolar: number;
  readonly camDistance: number;
}

export interface LegacyDowned {
  readonly idx: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly coat: WolfCoat;
  readonly sizeMul: number;
  readonly at: number;
}

export interface LegacyWolves {
  readonly kiroTamed: boolean;
  readonly kiroCoat: WolfCoat | null;
  readonly kiro: {
    readonly x: number;
    readonly z: number;
    readonly yaw: number;
  };
  readonly flags: {
    readonly shoreToast?: boolean;
    readonly firstWolf?: boolean;
  };
  readonly downed: Partial<LegacyDowned>;
}

export interface LegacyDish {
  readonly id: string;
  readonly hearts: number;
  readonly keys: readonly string[];
  readonly n: number;
}

export interface LegacyInventory {
  readonly dishes: readonly unknown[];
  readonly known: readonly unknown[];
  readonly koi: readonly unknown[]; // fish per koi kind, before food existed
}

export interface LegacyMarker {
  readonly id: string;
  readonly x: number;
  readonly z: number;
}

export interface LegacyTrailPoint {
  readonly x: number;
  readonly z: number;
}

export interface LegacyRegions {
  readonly seed: number;
  readonly sequence: readonly unknown[];
  readonly unlockedCount: number;
  readonly finished: boolean;
  readonly shrineNagShown: boolean;
  readonly keys: readonly unknown[];
  readonly travel: {
    readonly total?: number;
    readonly onFoot?: number;
    readonly swum?: number;
  };
}
