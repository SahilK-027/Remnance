import type { TabTitleConfig } from '../Types/tabTitle';

const INYO = '🚶‍♀️';

export const TAB_TITLE: TabTitleConfig = {
  game: 'Remnance: The Lost Woods',
  short: 'Remnance',
  frameTime: 450,
  cells: 7,
  propCells: [1, 5],
  gap: '　',
  away: '🌫️ Inyo waits in the mist',
  credits: '✨ Thank you for playing',
  shrine: '⛩️',
  night: { mover: INYO, props: ['🌲', '🌙'] },
  seasons: {
    spring: { mover: INYO, props: ['🌸', '🌳'] },
    rain: { mover: INYO, props: ['🌧️', '🌲'] },
    autumn: { mover: INYO, props: ['🍂', '🍁'] },
    winter: { mover: INYO, props: ['❄️', '🌲'] },
  },
  activities: {
    swimming: { mover: '🏊‍♀️', props: ['🌊', '🌊'] },
    boating: { mover: '🛶', props: ['🌊', '🪷'] },
    riding: { mover: '🏇', props: ['🌳', '🌾'] },
    gliding: { mover: '🪂', props: ['☁️', '🦅'] },
  },
};
