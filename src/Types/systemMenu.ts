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
  readonly volumes: Readonly<Record<VolumeName, number>>; // 0 to 1
}

export interface GearItem {
  readonly target: MenuTarget;
  readonly label: string;
  readonly icon: string; // hud_icons.svg symbol
  readonly action: Action;
}

export interface GearMenuConfig {
  readonly closeAfter: number; // s the open fan waits untouched before folding
  readonly items: readonly GearItem[];
}

export interface GearMenuEvents {
  picked: MenuTarget;
}

export interface SystemPage {
  readonly name: SystemPageName;
  readonly title: string;
  readonly sub: string;
  readonly help: string; // help strip line while nothing on the page is hovered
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
  readonly note: string;
}

export interface MinimapOption {
  readonly mode: MinimapMode;
  readonly label: string;
  readonly note: string;
}

export interface ControlBind {
  readonly label: string;
  readonly action?: Action; // key comes from the live binding
  readonly keys?: string; // mouse moves and keys outside the bindings
}

export interface ControlGroup {
  readonly title: string;
  readonly binds: readonly ControlBind[];
}

export interface SystemMenuText {
  readonly autoLabel: string;
  readonly autoNote: string;
  readonly recommended: string;
  readonly foliageAuto: string; // {label} and {reach} filled in
  readonly muteHelp: string;
  readonly masterHelp: string;
  readonly resetIdle: string;
  readonly rescueReady: string; // under I'm stuck, when it can be used
  readonly rescueBlocked: string; // under I'm stuck, during a fight
  readonly resetAsk: string;
  readonly fpsRefresh: number; // s between frame rate readouts
}

export interface SystemMenuConfig {
  readonly pages: readonly SystemPage[];
  readonly volumes: readonly VolumeSlider[];
  readonly foliage: readonly FoliageOption[];
  readonly minimap: readonly MinimapOption[];
  readonly hints: readonly HintsOption[];
  readonly controls: readonly ControlGroup[];
  readonly text: SystemMenuText;
}

export interface HintsOption {
  readonly isOn: boolean;
  readonly label: string;
  readonly note: string;
}

export interface SaveSummary {
  readonly keys: number;
  readonly regionsOpen: number;
  readonly regionTotal: number;
  readonly season: string;
  readonly day: number;
  readonly canRescue: boolean; // safe to fade back to solid ground right now
}

export interface SystemMenuEvents {
  closed: undefined;
  jump: MenuTarget;
  title: undefined;
  reset: undefined;
  rescue: undefined;
  audio: AudioSave;
  minimap: MinimapMode;
  hints: boolean;
}

export interface SystemMenuParts {
  readonly quality: Quality;
  readonly time: Time;
  readonly viewport: Viewport;
  readonly audio: AudioSave;
  readonly minimap: MinimapMode;
  readonly hints: boolean;
}
