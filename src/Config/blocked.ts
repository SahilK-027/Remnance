import type { BlockedConfig } from '../Types/blocked';

export const BLOCKED = {
  names: { glider: 'paraglider', scope: 'binoculars', torch: 'torch' },
  items: {
    riding: 'Get off {pet} to use the {item}.',
    ridingKuma: 'Press [Space] to attack with Kuma.',
    boat: 'Get out of the boat to use the {item}.',
    gliding: 'Land to use the {item}.',
    swimming: 'Get out of the water to use the {item}.',
    aiming: 'Lower the bow to use the {item}.',
    hurdles: 'Finish the trial to use the {item}.',
    shrine: 'Leave the shrine to use the {item}.',
    maze: 'You cannot use the {item} in the Green Shrine.',
    cooling: 'Paraglider ready in {left} s.',
  },
  calls: {
    boat: 'Get out of the boat to call {pet}.',
    gliding: 'Land to call {pet}.',
    shrine: '{pet} cannot come into the shrine.',
    recovering: '{pet} is recovering. You can ride him again soon.',
  },
} as const satisfies BlockedConfig;
