import type { TitleConfig } from '../Types/titleScreen';

export const TITLE_SCREEN = {
  version: 'Version 1',
  place: 'Whitetide Isle',
  seasonNames: {
    spring: 'Spring',
    rain: 'Monsoon',
    autumn: 'Autumn',
    winter: 'Winter',
  },
  beginNote: [
    { text: 'Start a new adventure on ' },
    { text: 'Whitetide Isle', isBold: true },
    { text: '.' },
  ],
  newGameNote: [
    { text: 'Start again from the beginning. This replaces your save.' },
  ],
  creditsNote: [{ text: 'See who made the game.' }],
} as const satisfies TitleConfig;
