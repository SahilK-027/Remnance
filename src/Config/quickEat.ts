export const QUICK_EAT = {
  biteTime: 0.6, // seconds from key press to the food landing
  lowHearts: 0.5, // share of max hearts at or below which the slot pulses
  toastHold: 2.4,
  fullText: 'Hearts already full',
  interruptedText: 'You were hit, so you stopped eating',
  tipText: 'Tap 1 to eat, hold 1 to switch food',
  tipHold: 7,
} as const;
