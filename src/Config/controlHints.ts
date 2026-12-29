import type { ControlHintsConfig } from '../Types/controlHints';
import { HORSE } from './horse';

export const CONTROL_HINTS = {
  mouse: { rightClick: 'Right-click', click: 'Left-click' },
  views: {
    bow: [
      { keys: ['weapon'], label: 'Aim' },
      { keys: ['menu'], label: 'Put bow away' },
    ],
    stick: [
      { keys: ['click', 'weapon'], label: 'Attack' },
      { keys: ['menu'], label: 'Put stick away' },
    ],
    bone: [
      { keys: ['click', 'weapon'], label: 'Attack' },
      { keys: ['menu'], label: 'Put bone away' },
    ],
    sword: [
      { keys: ['click', 'weapon'], label: 'Attack' },
      { keys: ['click', 'weapon'], label: 'Hold to spin' },
      { keys: ['menu'], label: 'Put sword away' },
    ],
    aimKey: [
      { keys: ['click', 'jump'], label: 'Shoot' },
      { keys: ['weapon'], label: 'Lower bow' },
    ],
    gliding: [
      { keys: ['left', 'right'], label: 'Steer' },
      { keys: ['glide'], label: 'Close paraglider' },
    ],
    riding: [
      { keys: ['sprint'], label: 'Hold to gallop' },
      { keys: ['jump'], label: 'Rear or jump' },
      { keys: ['ride'], label: 'Get off' },
    ],
    ridingBear: [
      { keys: ['jump'], label: 'Attack' },
      { keys: ['sprint'], label: 'Hold to run' },
      { keys: ['ride'], label: 'Get off' },
    ],
    callHorse: [{ keys: ['whistle'], label: `Call ${HORSE.name}` }],
    aimMouse: [
      { keys: ['click'], label: 'Shoot' },
      { keys: ['rightClick'], label: 'Let go to lower' },
    ],
  },
} as const satisfies ControlHintsConfig;
