import type Quality from '../Game/Core/Quality';
import type Time from '../Game/Core/Time';
import type Viewport from '../Game/Core/Viewport';
import type { Action } from './input';
import type { FoliageChoice } from './quality';

export type MenuTarget = 'map' | 'inventory' | 'system';

export type SystemPageName =
  | 'audio'
  | 'graphics'
  | 'interface'
  | 'controls'
  | 'progress';

export type VolumeName = 'master' | 'music' | 'ambient' | 'effects';

export type MinimapMode = 'rotate' | 'fixed';

export interface AudioSave {
  readonly isMuted: boolean;
  readonly volumes: Readonly<Record<VolumeName, number>>;
}

export interface LookSave {
  readonly sensitivity: number;
  readonly isInverted: boolean;
}

export interface SystemPage {
  readonly name: SystemPageName;
  readonly title: string;
  readonly icon: string; // hud_icons.svg symbol
}

export interface VolumeSlider {
  readonly name: VolumeName;
  readonly label: string;
  readonly help: string;
}

export interface FoliageOption {
  readonly choice: FoliageChoice;
  readonly label: string;
}

export interface MinimapOption {
  readonly mode: MinimapMode;
  readonly label: string;
  readonly note: string;
}

export interface ControlBind {
  readonly label: string;
  readonly action?: Action;
  readonly keys?: string;
}

export interface ControlGroup {
  readonly title: string;
  readonly binds: readonly ControlBind[];
}

export interface SystemMenuText {
  readonly lookLabel: string;
  readonly lookHelp: string;
  readonly autoLabel: string;
  readonly autoNow: string;
  readonly autoNote: string;
  readonly masterHelp: string;
  readonly resetIdle: string;
  readonly rescueReady: string;
  readonly rescueBlocked: string;
  readonly resetAsk: string;
  readonly fpsRefresh: number;
}

export interface SystemMenuConfig {
  readonly pages: readonly SystemPage[];
  readonly volumes: readonly VolumeSlider[];
  readonly foliage: readonly FoliageOption[];
  readonly minimap: readonly MinimapOption[];
  readonly controls: readonly ControlGroup[];
  readonly look: {
    readonly min: number;
    readonly max: number;
    readonly step: number;
  };
  readonly text: SystemMenuText;
}

export interface SaveSummary {
  readonly keys: number;
  readonly keyTotal: number;
  readonly regionsOpen: number;
  readonly regionTotal: number;
  readonly explored: number; // percent of the island
  readonly outfits: number;
  readonly outfitTotal: number;
  readonly travelled: number; // m
  readonly season: string;
  readonly day: number;
  readonly canRescue: boolean;
}

export interface SystemMenuEvents {
  closed: undefined;
  jump: MenuTarget;
  title: undefined;
  reset: undefined;
  rescue: undefined;
  audio: AudioSave;
  look: LookSave;
  minimap: MinimapMode;
  hints: boolean;
}

export interface SystemMenuParts {
  readonly quality: Quality;
  readonly time: Time;
  readonly viewport: Viewport;
  readonly audio: AudioSave;
  readonly look: LookSave;
  readonly minimap: MinimapMode;
  readonly hints: boolean;
}
