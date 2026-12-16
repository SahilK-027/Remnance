import type { ControlHintsConfig } from '../Types/controlHints';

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
    aimMouse: [
      { keys: ['click'], label: 'Shoot' },
      { keys: ['rightClick'], label: 'Let go to lower' },
    ],
  },
} as const satisfies ControlHintsConfig;
