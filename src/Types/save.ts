import type { AchievementsSave } from './achievements';
import type { ChestsSave } from './chests';
import type { ForageSave } from './forage';
import type { ObjectiveSave, RegionCardSave } from './hud';
import type { HurdlesSave } from './hurdleTrial';
import type { InventorySave } from './inventory';
import type { KiroSave } from './kiro';
import type { LessonsSave } from './lessons';
import type { LoadoutSave } from './loadout';
import type { MarkersSave, TrailSave } from './mainMap';
import type { FoliageChoice, QualityChoice, QualityTier } from './quality';
import type { RegionsSave } from './regions';
import type { ShrineKeysSave } from './shrineKeys';
import type { AudioSave, MinimapMode } from './systemMenu';
import type { TravelSave } from './travel';
import type { RainbowSave } from './weather';

export interface QualitySave {
  readonly quality: QualityChoice;
  readonly measuredQuality: QualityTier | null; // where Auto settled in play, null when not on Auto
  readonly foliage: FoliageChoice;
}

export interface SettingsSave extends QualitySave {
  readonly pauseOnBlur: boolean;
  readonly lessons: boolean; // tutorial lessons shown
  readonly hints: boolean; // control hints shown at the screen edge
  readonly qualityPicked: boolean; // the first-launch quality screen was answered
  readonly introSeen: boolean; // the story intro played for this game
  readonly endingSeen: boolean; // the credits played after the last shrine woke
  readonly audio: AudioSave;
  readonly minimap: MinimapMode;
}

export interface TimeSave {
  readonly hour: number;
  readonly dayCount: number;
  readonly day: number; // calendar day of the year, from 1
  readonly year: number; // from 1
  readonly lastBloodMoonDay: number;
  readonly rainbow: RainbowSave | null; // rainbows shown in the year it names
}

export interface BoatSave {
  readonly x: number;
  readonly z: number;
  readonly yaw: number; // rad
  readonly inBoat: boolean; // Inyo was seated, so a reload puts her back aboard
  readonly spawn: string; // default spawn it was saved against, a moved spawn makes the spot stale
}

export interface HorseSave {
  readonly isUnlocked: boolean; // earned in play, false while only the testing start opens him
  readonly x: number;
  readonly y: number; // m, feet
  readonly z: number;
  readonly yaw: number; // rad
  readonly isRiding: boolean; // Inyo was on his back, so a reload puts her there again
}

export type HuntsSave = Readonly<Record<string, number>>; // animal key → epoch ms its slot respawns

export interface CameraSave {
  readonly azimuth: number; // rad
  readonly polar: number; // rad
  readonly distance: number; // m
}

export interface PlayerSave {
  readonly x: number;
  readonly y: number; // m, feet
  readonly z: number;
  readonly yaw: number; // rad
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
  readonly horse: HorseSave | null; // null until the first write
  readonly hunts: HuntsSave;
  readonly kiro: KiroSave | null; // null until the first write
  readonly forage: ForageSave | null; // null until the first write
  readonly pets: PetsSave;
  readonly loadout: LoadoutSave | null; // null until the first write
  readonly regions: RegionsSave | null; // null until the first write
  readonly player: PlayerSave | null; // null until the first write
  readonly chests: ChestsSave;
  readonly hurdles: HurdlesSave;
  readonly lessons: LessonsSave;
  readonly travel: TravelSave;
  readonly regionCards: RegionCardSave;
  readonly shrineKeys: ShrineKeysSave;
  readonly objective: ObjectiveSave;
  readonly markers: MarkersSave;
  readonly trail: TrailSave;
  readonly inventory: InventorySave;
  readonly achievements: AchievementsSave | null; // null until the first write
}

export type SaveSection = keyof SaveData;

export interface SaveFile {
  readonly version: number;
  readonly data: Partial<SaveData>;
}
