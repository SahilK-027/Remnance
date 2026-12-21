import type { ControlHintsConfig } from '../Types/controlHints';
import { HORSE } from './horse';

export const CONTROL_HINTS = {
  mouse: { rightClick: 'Right-click', click: 'Left-click' },
  views: {
    bow: [
      { keys: ['aim'], label: 'Hold to aim' },
      { keys: ['archery'], label: 'Put bow away' },
    ],
    aimKey: [
      { keys: ['aim'], label: 'Let go to shoot' },
      { keys: ['menu'], label: 'Cancel' },
    ],
    glide: [{ keys: ['glide'], label: 'Glide' }],
    gliding: [
      { keys: ['left', 'right'], label: 'Steer' },
      { keys: ['glide'], label: 'Close glider' },
    ],
    riding: [
      { keys: ['sprint'], label: 'Hold to gallop' },
      { keys: ['jump'], label: 'Rear or jump' },
      { keys: ['ride'], label: 'Get off' },
    ],
    callHorse: [{ keys: ['whistle'], label: `Call ${HORSE.name}` }],
    aimMouse: [
      { keys: ['click'], label: 'Shoot' },
      { keys: ['rightClick'], label: 'Let go to lower' },
    ],
  },
} as const satisfies ControlHintsConfig;
