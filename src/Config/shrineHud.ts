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
  kicker: 'Shrine Trial',
  complete: 'Trial Complete',
  claim: 'Take the reward, then touch the shrine stone to lift the wall',
  claimToast: 'Claim your reward on the platform.',
  revealed: 'region revealed on your map',
  allRevealed: 'Every veil is lifted. The island remembers.',
  path: {
    title: 'The Remembered Path',
    intro: 'Walk the path as it was remembered.',
    held: 'The path holds.',
    recall: 'Approach the memory terminal and recall the path',
    walk: 'Walk the path from the light beam, step only on its tiles',
    memorise: 'Memorise the path, it will fade',
    stay: 'Stay on the path. A wrong tile resets you',
    recallUnseen: 'Go to the memory terminal and recall the path',
    recallRetry: 'Recall the path at the memory terminal, then retry',
    recallFlash:
      'Your correct tiles flash once more. Recall the path at the terminal, then retry',
    recallNew: 'Recall the new path at the memory terminal',
    timer: {
      trail: 'The path reveals',
      hold: 'Memorise the path',
      fade: 'Fading',
    },
    halfway: 'Halfway across, keep to the path',
    oneRow: 'One row to go',
    notOnPath: 'That tile is not on the path',
    wrong: 'Wrong tile',
    tries: {
      many: 'tries left on this path',
      last: 'Last try. Miss again and the path changes',
      none: 'That was the last try. The path will shift',
    },
    longer: 'The shrine grants you a longer look',
    changed: 'The path has changed. Watch it again.',
    showsAgain:
      'The path shows again. Your steps are forgotten, start over from the beam',
    abandoned: 'Attempt abandoned. Step on the start tile to begin again',
    early: 'Memorise first, the trial begins once the path fades',
    casual: 'This floor hides a trial. Recall the path at the memory terminal',
    nudge: 'Press E at the memory terminal to see the path',
    nudgeEvery: 60, // s without a recall between two nudges
  },
  maze: {
    title: 'The Old Labyrinth',
    intro:
      'Something glows at the heart of the labyrinth. Any opening can lead there.',
    held: 'The maze is walked.',
    find: 'Find the way to the heart of the maze and press the button',
    sunk: 'The walls sink. Walk across to the platform and claim your reward.',
    preview: 10, // s the map stays open from the first step in
    peeks: 3,
    peekTime: 6, // s each later look lasts
    memorise: 'Memorise it. Fades in',
    closes: 'Closes in',
    faded: 'The map has faded. Press Z for a short look:',
    noLooks: 'No looks left. Find the way by the lamps.',
    chip: {
      view: 'View map',
      hide: 'Hide map',
      look: 'Look at map',
      none: 'No looks left',
    },
  },
  wind: {
    title: 'Read the Wind',
    intro: 'Read the wind. Score {pass} to wake the shrine.',
    held: 'The wind is read.',
    begin: 'Begin the trial at the terminal, bow in hand',
    retry: 'Return to the terminal for a new wind and new targets',
    start: 'Stand on the mark. The wind shifts after every arrow.',
    turns: 'The wind turns. Round {round} of {rounds}.',
    outOfArrows: 'Out of arrows at {score}. Try again at the terminal.',
    tooClose: "Too close to the target. Shoot from the archer's mark",
    offMark: "Shoot from the archer's mark",
    gateEvery: 3, // s between two off-the-mark toasts
    passHold: 2.6, // s the gauge stays after a pass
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
