import type { TitleConfig } from '../Types/titleScreen';

export const TITLE_SCREEN = {
  version: 'Demo 0.1',
  place: 'Whitetide Isle',
  seasonNames: {
    spring: 'Spring',
    rain: 'Monsoon',
    autumn: 'Autumn',
    winter: 'Winter',
  },
  beginNote: [
    { text: 'Wake on the shore of ' },
    { text: 'Whitetide Isle', isBold: true },
    { text: '.' },
  ],
  newGameNote: [
    { text: 'Start over from the shore. Asks before erasing your save.' },
  ],
  creditsNote: [{ text: 'Who made this.' }],
} as const satisfies TitleConfig;
