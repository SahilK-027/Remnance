import type { AchievementsSave } from './achievements';
import type { BonkiesSave } from './bonkies';
import type { ChestsSave } from './chests';
import type { ForageSave } from './forage';
import type { ObjectiveSave, RegionCardSave } from './hud';
import type { HurdlesSave } from './hurdleTrial';
import type { InventorySave } from './inventory';
import type { KiroSave } from './kiro';
import type { LessonsSave } from './lessons';
import type { LoadoutSave } from './loadout';
import type { ExplorationSave, MarkersSave, TrailSave } from './mainMap';
import type { MountWoundsSave } from './mount';
import type { FoliageChoice, QualityChoice, QualityTier } from './quality';
import type { RegionsSave } from './regions';
import type { ShrineKeysSave } from './shrineKeys';
import type { AudioSave, LookSave, MinimapMode } from './systemMenu';
import type { TravelSave } from './travel';
import type { VillageSave } from './villages';
import type { RainbowSave } from './weather';
import type { WolvesSave } from './wolves';
import type { YutaSave } from './yuta';

export interface QualitySave {
  readonly quality: QualityChoice;
  readonly measuredQuality: QualityTier | null; // where Auto settled in play, null when not on Auto
  readonly foliage: FoliageChoice;
}

export interface SettingsSave extends QualitySave {
  readonly pauseOnBlur: boolean;
  readonly lessons: boolean;
  readonly hints: boolean;
  readonly qualityPicked: boolean; // the first-launch quality screen was answered
  readonly introSeen: boolean;
  readonly endingSeen: boolean;
  readonly audio: AudioSave;
  readonly look: LookSave;
  readonly minimap: MinimapMode;
}

export interface TimeSave {
  readonly hour: number;
  readonly dayCount: number;
  readonly day: number;
  readonly year: number;
  readonly lastBloodMoonDay: number;
  readonly rainbow: RainbowSave | null;
}

export interface BoatSave {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly inBoat: boolean; // Inyo was seated, so a reload puts her back aboard
  readonly spawn: string; // default spawn it was saved against, a moved spawn makes the spot stale
}

export interface MountSave {
  readonly isUnlocked?: boolean; // only in saves from before Horo joined the companions
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly isRiding: boolean; // Inyo was on his back, so a reload puts her there again
  readonly wounds?: MountWoundsSave; // only for one who can be bitten
}

export type HuntsSave = Readonly<Record<string, number>>; // animal key → epoch ms its slot respawns

export interface CameraSave {
  readonly azimuth: number;
  readonly polar: number;
  readonly distance: number;
}

export interface PlayerSave {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly hearts: number; // full hearts when saved while downed
  readonly gold: number; // hearts
  readonly camera: CameraSave | null;
}

export interface PetsSave {
  readonly isTorchOn: boolean; // false once Inyo puts it out at night, lit at dusk otherwise
}

export interface SaveData {
  readonly settings: SettingsSave;
  readonly time: TimeSave | null; // null until the first write
  readonly boat: BoatSave | null; // null until the boat is first saved
  readonly horse: MountSave | null; // null until the first write
  readonly bear: MountSave | null; // null until the first write
  readonly hunts: HuntsSave;
  readonly wolves: WolvesSave;
  readonly bonkies: BonkiesSave;
  readonly kiro: KiroSave | null; // null until the first write
  readonly forage: ForageSave | null; // null until the first write
  readonly pets: PetsSave;
  readonly yuta: YutaSave;
  readonly loadout: LoadoutSave | null; // null until the first write
  readonly regions: RegionsSave | null; // null until the first write
  readonly player: PlayerSave | null; // null until the first write
  readonly chests: ChestsSave;
  readonly hurdles: HurdlesSave;
  readonly lessons: LessonsSave;
  readonly travel: TravelSave;
  readonly regionCards: RegionCardSave;
  readonly villages: VillageSave;
  readonly shrineKeys: ShrineKeysSave;
  readonly objective: ObjectiveSave;
  readonly markers: MarkersSave;
  readonly trail: TrailSave;
  readonly exploration: ExplorationSave;
  readonly inventory: InventorySave;
  readonly achievements: AchievementsSave | null; // null until the first write
}

export type SaveSection = keyof SaveData;

export interface SaveFile {
  readonly version: number;
  readonly data: Partial<SaveData>;
}
