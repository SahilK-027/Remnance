import type { RewardCard } from './chests';
import type { SwordWield } from './sword';

export interface BoneConfig {
  readonly wield: SwordWield;
  readonly card: RewardCard;
  readonly airTo: number;
  readonly ground: {
    readonly middle: number;
    readonly reach: number;
    readonly glintRadius: number;
    readonly glintsAlong: readonly number[];
  };
}
