import type { RewardCard } from './chests';
import type { CompanionId, OutfitId } from './loadout';

export type TravelField = 'total' | 'onFoot' | 'swum';

export interface TravelMilestone {
  readonly id: string;
  readonly field: TravelField;
  readonly metres: number;
  readonly companion: CompanionId | null;
  readonly outfit: OutfitId | null;
  readonly card: RewardCard;
}

export interface TravelConfig {
  readonly milestones: readonly TravelMilestone[];
  readonly maxStep: number; // m in one frame above which the move is a teleport, not travel
}

export interface TravelSave {
  readonly total: number; // m on foot, swimming, by boat, riding and gliding
  readonly onFoot: number; // m walking and running
  readonly swum: number; // m swimming, not in the boat
}

export interface TravelMode {
  readonly isSwimming: boolean;
  readonly isInBoat: boolean;
  readonly isRiding: boolean;
  readonly isGliding: boolean;
}

export interface TravelEvents {
  reached: TravelMilestone;
}
