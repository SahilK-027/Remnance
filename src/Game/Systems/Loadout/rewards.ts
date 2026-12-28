import type { Reward } from '../../../Types/chests';
import type Loadout from './Loadout';

export function giveReward(loadout: Loadout, reward: Reward): void {
  switch (reward.kind) {
    case 'gear':
      loadout.earnGear(reward.gear);
      break;
    case 'outfit':
      loadout.earnOutfit(reward.outfit);
      break;
    case 'arrow':
      loadout.earnArrow(reward.arrow);
      break;
    case 'horo':
      loadout.earnCompanion('horo');
      break;
    case 'food':
      break;
  }
}

export function takeReward(loadout: Loadout, reward: Reward): void {
  switch (reward.kind) {
    case 'gear':
      loadout.loseGear(reward.gear);
      break;
    case 'arrow':
      loadout.loseArrow(reward.arrow);
      break;
    case 'outfit':
    case 'horo':
    case 'food':
      break;
  }
}
