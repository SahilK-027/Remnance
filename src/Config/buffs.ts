import type { BuffsConfig } from '../Types/buffs';

export const BUFFS = {
  cookedTime: 60,
  rawTime: 30,
  maxActive: 3,
  maxPerDish: 3,
  warnTime: 10,
  toastHold: 4.5,
  fullText: 'You already have 3 food boosts. Wait for one to end',
  tipHold: 7,
  discoverTip: 'New boost: {name}. {effect}',
  discoverMany: 'New boosts: {names}. See the Guide.',
  wind: { name: 'Extra stamina', effect: 'Used before your own stamina' },
  list: {
    swim: {
      name: 'Swift swim',
      effect: 'Swim 30% faster',
      icon: 'buff-swim',
      color: '#6fd6e8',
      scale: 1.3, // swim speed
    },
    fleet: {
      name: 'Swift sprint',
      effect: 'Sprint 15% faster',
      icon: 'buff-fleet',
      color: '#ffd36b',
      scale: 1.15, // sprint speed
    },
    mending: {
      name: 'Fast healing',
      effect: 'Hearts refill 3× faster',
      icon: 'buff-mending',
      color: '#ff7a8a',
      scale: 3, // heart regen speed and the wait after a hit
    },
    guard: {
      name: 'Guard',
      effect: 'Take 25% less damage from hits',
      icon: 'buff-guard',
      color: '#f0964a',
      scale: 0.75, // damage taken
    },
    steady: {
      name: 'Steady',
      effect: 'Stamina drains 30% slower',
      icon: 'buff-steady',
      color: '#8fd18a',
      scale: 0.7, // stamina drain
    },
    soar: {
      name: 'Long glide',
      effect: 'Paraglider falls 40% slower',
      icon: 'buff-soar',
      color: '#b9a8ff',
      scale: 0.6, // glider sink rate
    },
  },
} as const satisfies BuffsConfig;
