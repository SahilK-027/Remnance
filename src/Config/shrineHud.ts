import type { ShrineHudConfig } from '../Types/shrineHud';

export const SHRINE_HUD = {
  windEase: 8,
  windDelay: 1.4,
  windBars: 5,
  windPerBar: 1.8,
  lowArrows: 2,
  mazePad: 0.25,
  mazeYou: 0.3,
} as const satisfies ShrineHudConfig;

export const SHRINE_COACH = {
  kicker: 'Shrine trial',
  complete: 'Trial complete',
  claim: 'Go to the platform and activate the shrine',
  claimToast: 'Now activate the shrine on the platform.',
  revealed: 'Region is now open. Check your map.',
  path: {
    title: 'Hidden Path Trial',
    intro: 'Use the terminal to see the safe path.',
    held: 'You found the path.',
    recall: 'Use the terminal to see the safe path',
    walk: 'Start at the light beam. Step only on safe tiles',
    memorise: 'Remember the path. It will disappear',
    stay: 'Step only on the safe tiles',
    recallUnseen: 'Go to the terminal to see the safe path',
    recallRetry: 'See the path again at the terminal, then retry',
    recallFlash: 'The safe tiles light up again. Then retry',
    recallNew: 'Go to the terminal to see the new path',
    timer: {
      trail: 'Showing the path',
      hold: 'Remember the path',
      fade: 'Fading',
    },
    halfway: 'Halfway done.',
    oneRow: 'One row left.',
    notOnPath: 'That tile is not safe',
    wrong: 'Wrong tile',
    tries: {
      many: 'tries left',
      last: 'last try before the path changes',
      none: 'no tries left, the path will change',
    },
    longer: 'You get more time to see the path.',
    changed: 'The path changed. Use the terminal to see it.',
    showsAgain: 'Path shown again. Start from the light beam.',
    abandoned: 'You left the path. Go back to the start tile.',
    early: 'Wait until the path disappears, then start.',
    casual: 'Use the terminal first to see the safe path.',
    nudge: 'Press [E] at the terminal to see the safe path.',
    nudgeEvery: 60, // s without a recall between two nudges
  },
  maze: {
    title: 'Maze Trial',
    intro: 'Find your way to the glowing button in the middle.',
    held: 'You solved the maze.',
    find: 'Reach the middle of the maze and press the button',
    sunk: 'The walls are down. Activate the shrine.',
    preview: 10, // s the map stays open from the first step in
    peeks: 3,
    peekTime: 6, // s each later look lasts
    memorise: 'Remember the map. It closes in',
    closes: 'Closes in',
    faded: 'Map closed. Press [Z] to look again:',
    noLooks: 'No looks left. Follow the lamps.',
    chip: {
      view: 'View map',
      hide: 'Hide map',
      look: 'Look at map',
      none: 'No looks left',
    },
  },
  wind: {
    title: 'Archery Trial',
    intro: 'Score {pass} points. Wind pushes your arrows.',
    held: 'You reached the score.',
    begin: 'Use the terminal to start the trial',
    retry: 'Use the terminal to try again',
    start: 'Stand on the mark. The wind changes every shot.',
    turns: 'Round {round} of {rounds}. New target.',
    outOfArrows: 'Out of arrows at {score}. Use the terminal to retry.',
    tooClose: 'Too close. Shoot from the mark on the floor.',
    offMark: 'Shoot from the mark on the floor.',
    gateEvery: 3, // s between two off-the-mark toasts
    passHold: 2.6,
    rim: 'Rim',
    miss: 'Miss',
    bigFrom: 10, // points that make a big pop
  },
} as const;

export const TRIAL_COACH = {
  blue: SHRINE_COACH.path,
  red: SHRINE_COACH.wind,
  green: SHRINE_COACH.maze,
} as const;
