import type { HurdleFailure, HurdleGuide } from './hurdleTrial';
import type { KeyRoute } from './shrineKeys';

export type HudRegionName =
  | 'status'
  | 'map'
  | 'race'
  | 'notice'
  | 'actions'
  | 'gear'
  | 'tools'
  | 'belt'
  | 'hints';

export interface ToolSlotView {
  readonly isShown: boolean; // Inyo has the tool
  readonly isUsable: boolean; // dimmed in place while not
  readonly isActive: boolean;
  readonly cooldown?: number; // share of the repack left, 0 when ready
}

export type HudEntrance = 'rise' | 'pop';

export interface HudMotionConfig {
  readonly enter: number; // s
  readonly exit: number; // s
  readonly reflow: number; // s
  readonly rise: number; // px an entering item rises from
  readonly pop: number; // s, a tool button popping in
  readonly stagger: number; // s between tool buttons popping in together
}

export type HudIcon =
  | 'info'
  | 'trial-ring'
  | 'trial-hurdle'
  | 'feather'
  | 'paw'
  | 'meat'
  | 'map'
  | 'shrine'
  | 'eye'
  | 'steps'
  | 'tile'
  | 'arrow'
  | 'check'
  | 'buff-swim'
  | 'buff-fleet'
  | 'buff-mending'
  | 'buff-guard'
  | 'buff-steady'
  | 'buff-soar';

export type ToastKind = 'info' | 'warn' | 'good';

export interface ToastRequest {
  readonly text: string;
  readonly kind?: ToastKind;
  readonly icon?: HudIcon;
  readonly hold?: number; // s
}

export interface BannerRequest {
  readonly title: string;
  readonly kicker?: string;
  readonly sub?: string;
  readonly accent?: readonly [number, number, number]; // 0 to 255
  readonly hold?: number; // s
}

export interface FieldNoticesConfig {
  readonly kiroWorn: string;
  readonly kiroSenses: string;
  readonly revaSenses: string;
  readonly kiroShore: string;
  readonly kiroLostTrail: string;
  readonly revaStruck: string;
  readonly stuck: string; // tip when Inyo pushes without moving
  readonly glideRepeat: number; // s before the too-low toast may show again
  readonly horseUnreachable: string;
  readonly noBow: string;
  readonly noGlider: string;
  readonly noScope: string;
  readonly missingRepeat: number; // s before a missing-gear toast may show again
  readonly ringsStart: string; // {glide}: key label
  readonly ringsStartHold: number; // s
  readonly ringsDone: string;
  readonly ringsMissed: string;
  readonly ringsShort: string; // landed on the spire without every ring
  readonly hurdlesTitle: string;
  readonly hurdlesGuide: Readonly<Record<HurdleGuide, string>>; // {limit}: s, {sprint} and {jump}: key labels
  readonly hurdlesCall: string;
  readonly hurdlesStart: string;
  readonly hurdlesGo: string;
  readonly hurdlesRestart: string;
  readonly hurdlesDone: string;
  readonly hurdlesDoneAgain: string;
  readonly hurdlesRecord: string;
  readonly hurdlesBest: string; // {time}: s
  readonly hurdlesFailed: Readonly<Record<HurdleFailure, string>>;
  readonly revealedKicker: string;
  readonly revealedTitle: string; // {region}: the shrine just woken
  readonly finishKicker: string;
  readonly finishSub: string;
  readonly wolfScent: string; // {bow} and {aim}: key labels
  readonly wolfNear: number; // m a hunting wolf must be within, and on screen, for the scent toast
}

export interface NoticesConfig {
  readonly iconSheet: string;
  readonly gap: number; // s of quiet between two centre pieces
  readonly toastHold: number; // s
  readonly toastChainHold: number; // s cap per toast while a queue drains
  readonly toastWaitMax: number;
  readonly toastStale: number; // s a waiting toast lives before it is dropped
  readonly bannerHold: number; // s
  readonly bannerAccent: readonly [number, number, number];
}

export interface RegionCardConfig {
  readonly settle: number; // s inside a new region before the card shows
  readonly firstHold: number; // s
  readonly revisitHold: number; // s
  readonly titles: readonly string[];
  readonly lore: readonly string[];
}

export interface RegionCardSave {
  readonly seen: readonly number[];
}

export interface NoticesState {
  readonly region: number; // -1 outside every region
  readonly isBlocked: boolean; // a menu, map, shrine or title owns the screen
}

export interface ObjectiveConfig {
  readonly tint: number; // hex, fallback needle and count colour
  readonly tick: number; // s between updates
  readonly sealedNear: number; // m from a sealed shrine where its plate line shows
  readonly compass: readonly string[]; // clockwise from north
  readonly doneTitle: string;
  readonly doneReason: string;
  readonly sealedText: string;
  readonly keysTitle: string;
  readonly keysReason: string; // reason words when the key has no route
}

export interface ObjectiveSave {
  readonly pinnedKey: number | null; // key id picked in the Inventory
}

export interface ObjectiveView {
  readonly title: string;
  readonly count: string | null; // found / needed beside the title
  readonly route: KeyRoute | null; // how the target key is reached
  readonly reason: string;
  readonly angle: number | null; // rad clockwise from camera forward, null without a target
  readonly progress: number; // 0 to 1
  readonly tint: number; // hex, the shrine region's colour
}

export interface NoticesEvents {
  regionSeen: readonly number[];
}

export interface StaminaWheelConfig {
  readonly chest: number;
  readonly sliceLife: readonly [number, number];
  readonly cutFade: number;
  readonly critical: number;
  readonly follow: number;
}

export interface PetCallView {
  readonly text: string; // who sensed what
  readonly icon: string; // symbol id in the HUD icon sheet
}

export type TrialResultSlot = 'primary' | 'secondary';

export interface TrialResultTexts {
  readonly title: string;
  readonly primary: string;
  readonly secondary: string;
}

export interface TrialResultConfig {
  readonly failed: TrialResultTexts; // primary rides again
  readonly won: TrialResultTexts; // primary leaves
}

export interface TrialResultView {
  readonly isWon: boolean;
  readonly kicker: string;
  readonly reason: string;
  readonly taken: number;
  readonly total: number;
  readonly time: number; // s
  readonly best: number | null; // s, null before the first win
}

export interface TrialResultEvents {
  chosen: 'retry' | 'leave';
}
