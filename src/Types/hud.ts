import type * as THREE from 'three';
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
  | 'belt';

export interface ToolSlotView {
  readonly isShown: boolean;
  readonly icon: string; // hud_icons.svg symbol
  readonly art: string | null; // a painted picture shown instead of the icon
  readonly isActive: boolean;
  readonly cooldown: number; // share of the repack left, 0 when ready
}

export type HudEntrance = 'rise' | 'pop';

export interface HudMotionConfig {
  readonly enter: number;
  readonly exit: number;
  readonly reflow: number;
  readonly rise: number; // px an entering item rises from
  readonly pop: number;
  readonly stagger: number;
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
  readonly hold?: number;
  readonly isTakingOver?: boolean; // ends the title and hints before it, they are out of date
}

export interface TitleRequest {
  readonly title: string;
  readonly sub?: string;
  readonly isMessage?: boolean; // news such as a finished trial, smaller than the name of a place
  readonly hold?: number;
  readonly region?: number; // the region it names, which then gets no title of its own
}

export interface FieldNoticesConfig {
  readonly kiroWorn: string;
  readonly kiroHealHint: string;
  readonly kiroFinds: string;
  readonly shioFinds: string;
  readonly sendToHunt: string;
  readonly kiroShore: string;
  readonly kiroLostTrail: string;
  readonly revaStruck: string;
  readonly stuck: string; // tip when Inyo pushes without moving
  readonly glideRepeat: number;
  readonly mountUnreachable: string;
  readonly mountDowned: string; // {name}: the pet
  readonly mountDownedRiding: string; // {name}: the pet, {ride}: key label
  readonly noWeapon: string;
  readonly wakeHold: number;
  readonly stickPicked: string; // {weapon}: key label
  readonly stickWaiting: string; // {switch}: key label, when another weapon is equipped
  readonly stickCount: string;
  readonly stickNext: string;
  readonly stickEquip: string;
  readonly noGlider: string;
  readonly noScope: string;
  readonly padNoGlider: string;
  readonly shrineNeedsBow: string;
  readonly horseAway: string;
  readonly horseMissing: string;
  readonly noFood: string;
  readonly spinTired: string;
  readonly chestRiding: string; // {pet}
  readonly wallLocked: string; // {shrine}, {region}: the land behind the wall
  readonly missingRepeat: number;
  readonly chestLocked: {
    readonly wolf: string;
    readonly wolfNoStick: string;
    readonly bonkies: string;
    readonly bonkiesNoWeapon: string;
    readonly bonkiesRiding: string; // {pet}
    readonly rings: string;
    readonly hurdles: string;
    readonly hurdlesNoHorse: string;
  };
  readonly ringsStart: string; // {glide}: key label
  readonly ringsTitle: string;
  readonly ringsDone: string;
  readonly ringsMissed: string;
  readonly ringsAbandoned: string;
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
  readonly hurdlesBest: string;
  readonly hurdlesFailed: Readonly<Record<HurdleFailure, string>>;
  readonly revealedTitle: string; // {region}: the shrine just woken
  readonly revealedSub: string; // {region}: the one it opened
  readonly finishTitle: string;
  readonly wolfScent: string; // {weapon}: key label
  readonly kumaFights: string; // {ride} and {attack}: key labels
  readonly sentryTip: string; // {weapon}: key label
  readonly sentryArmed: string;
  readonly sentryBeaten: string;
  readonly bonkiesBeaten: string;
  readonly wolfNear: number; // a hunting wolf must be within this, and on screen, for the scent toast
}

export interface NoticesConfig {
  readonly iconSheet: string;
  readonly gap: number;
  readonly toastHold: number;
  readonly toastChainHold: number;
  readonly readBase: number;
  readonly readRate: number;
  readonly toastWaitMax: number;
  readonly pictureWait: number;
  readonly toastStale: number;
  readonly titleHold: number;
  readonly titleFade: number;
}

export interface RegionCardConfig {
  readonly settle: number;
  readonly firstHold: number;
  readonly revisitHold: number;
}

export interface RegionCardSave {
  readonly seen: readonly number[];
}

export interface NoticesState {
  readonly region: number;
  readonly isInVillage: boolean; // its own title stands in for the region's
  readonly isBlocked: boolean;
  readonly isHeld: boolean; // a level-up has the top of the screen, so nothing new starts
}

export interface ObjectiveConfig {
  readonly tint: number;
  readonly tick: number;
  readonly sealedNear: number;
  readonly compass: readonly string[]; // clockwise from north
  readonly doneTitle: string;
  readonly doneReason: string;
  readonly sealedText: string;
  readonly routeNear: number;
  readonly keysTitle: string;
  readonly keysReason: string;
}

export interface ObjectiveSave {
  readonly pinnedKey: number | null;
}

export interface ObjectiveView {
  readonly title: string;
  readonly count: string | null;
  readonly route: KeyRoute | null;
  readonly reason: string;
  readonly angle: number | null; // clockwise from camera forward, null without a target
  readonly progress: number;
  readonly tint: number;
}

export interface NoticesEvents {
  regionSeen: readonly number[];
}

export interface StaminaWheelConfig {
  readonly chest: number;
  readonly sliceLife: readonly [number, number];
  readonly cutFade: number;
  readonly burst: {
    readonly least: number;
    readonly hold: number;
    readonly ease: number;
    readonly slowest: number;
  };
  readonly critical: number;
  readonly follow: number;
  readonly reach: number;
}

export interface PetCallView {
  readonly text: string;
  readonly action: string;
  readonly icon: string;
}

export type TrialResultSlot = 'primary' | 'secondary';

export interface TrialResultTexts {
  readonly title: string;
  readonly primary: string;
  readonly secondary: string;
}

export interface TrialResultConfig {
  readonly failed: TrialResultTexts;
  readonly won: TrialResultTexts;
}

export interface TrialResultView {
  readonly isWon: boolean;
  readonly kicker: string;
  readonly reason: string;
  readonly taken: number;
  readonly total: number;
  readonly time: number;
  readonly best: number | null; // null before the first win
}

export interface TrialResultEvents {
  chosen: 'retry' | 'leave';
}

export type FighterId = 'kiro' | 'kuma'; // the pets wolves can bite

export interface PetHealthView {
  readonly id: FighterId;
  readonly health: number; // bites the pet can still take
  readonly most: number;
}

export interface PetRestView {
  readonly name: string;
  readonly left: number;
  readonly total: number;
  readonly hint: string; // follows the time left, empty for none
  readonly position: THREE.Vector3;
}

export type PetHealthConfig = Readonly<
  Record<FighterId, { readonly name: string; readonly icon: string }>
>;
