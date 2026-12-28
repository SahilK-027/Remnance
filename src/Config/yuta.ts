import type {
  TalkBoxConfig,
  YutaCampConfig,
  YutaConfig,
  YutaTalkConfig,
} from '../Types/yuta';

// Places in the camp are measured from the middle of the house: x to its left, z out of its front doors.
export const YUTA_CAMP = {
  at: { x: 385, z: -2, yaw: 3.665 }, // a clearing in the deep woods of the Green region
  shownWithin: 260,
  house: {
    scale: 1.12,
    doors: [
      [2.58, 6.38],
      [-5.6, 3.36],
    ], // the floor sits at the highest ground under these steps
    navRadius: 7.2,
    clearings: [
      [-1.8, -1.8],
      [2.6, 2.9],
      [-0.2, 8.9],
    ],
  },
  yuta: { x: -2.9, z: 8.2, yaw: 0.2 }, // the sitting stone in rocks_placement.pack is 0.55 behind him
  kuma: { x: 2.77, z: 8.39, yaw: -1 },
  kumaCalm: 4, // time without danger before he sits down again
  kumaWalk: {
    path: [
      [2.45, 9.9],
      [1.6, 11.2],
      [-0.83, 11.86],
    ], // x, z, between the honeycombs and round the fire to Inyo's side
    faces: [-2.4, 10.65], // where Inyo stands
    speed: 1.45,
    turnRate: 2.4,
    reach: 0.25, // distance from a point that counts as there
    rise: 0.9, // time to stand up before the first step
  },
  fire: {
    x: -0.6,
    z: 9.6,
    size: [1.15, 1.5],
    lift: 0.06, // low enough for the logs to hold the flame
    foot: 0.18,
    clear: 0.1,
    navRadius: 0.9,
    shownWithin: 130,
    sound: { within: 24, volume: 1.6, pitch: 0.85, fade: 0.8 },
  },
  combs: [
    [1.68, 9.18, 0.4, 0.5],
    [1.35, 8.6, 2.2, 0.46],
    [1.1, 9.35, 4.1, 0.36],
    [1.84, 10.02, 1.3, 0.4],
    [3.12, 9.9, 5.2, 0.42],
    [1.45, 7.95, 3.6, 0.42],
    [3.6, 9.2, 0.8, 0.36],
    [1.38, 10.12, 0.2, 0.32],
  ], // x, z, yaw, size
  smoke: {
    at: [1.34, 8.3, -0.9], // the chimney top, x, y above the floor, z
    size: [3.7, 6.5],
    color: 0xf6f0e6,
    shade: 0x99949a,
    strength: 0.85,
    lean: 0.03,
    maxLean: 0.2,
  },
  bodies: {
    yuta: { radius: 0.54, height: 2.3 },
    kuma: { radius: 0.85, height: 1.4 },
    fire: { radius: 0.5, height: 1.2 },
  },
} as const satisfies YutaCampConfig;

export const YUTA = {
  scale: 1.2, // the model is 1.95 m tall, this makes him 2.34 m
  stay: 24, // game hours he stays after giving Kuma to her
  vanishTime: 3,
  fade: 0.35,
  shownWithin: 110,
  notice: { near: 9, far: 17 }, // he rises inside the first and sits down again past the second
  talkWithin: 3.6,
  look: {
    within: 14,
    yaw: 0.95,
    pitch: 0.3,
    rate: 3.5,
    chestShare: 0.25,
    eyes: 2.06,
  },
  fright: {
    look: 2.5, // time he keeps his eyes on the danger
    fade: 0.15,
    riseSpeed: 2,
    jumpSpeed: 1.5,
    voicePitch: 1.2,
    heardWithin: 30,
    lines: { arrow: 'Careful with that bow!', fire: 'Watch out, fire!' },
    names: { met: 'Yuta', stranger: 'Old man' },
  },
} as const satisfies YutaConfig;

export const TALK_BOX = {
  lettersPerSecond: 46,
} as const satisfies TalkBoxConfig;

// {need} and {count} become the honeycombs he asks for and the ones she has.
export const YUTA_TALK = {
  names: { yuta: 'Yuta', inyo: 'Inyo' },
  honey: { id: 'honey', need: 10 },
  inyoAhead: 2.5,
  mountAside: 4, // her horse or bear waits this far to her left, out of the shots
  fade: 0.3,
  shots: {
    over: { at: [0.95, 1.8, 4.3], look: [-0.1, 1.35, 0] },
    close: { at: [0.95, 1.85, 2.1], look: [0.05, 1.78, 0] },
    inyo: { at: [0.85, 1.5, 0.85], look: [-0.05, 1.08, 2.5] },
    kuma: { at: [3.7, 1.2, 5.1], look: [4.75, 0.6, 1.5] },
    wide: { at: [1.6, 2.7, 7.8], look: [1.9, 1.35, 0] },
  }, // measured from where he stands: x to his left, y up, z ahead of him
  scenes: {
    first: {
      lines: [
        {
          text: "Oh! Hello there. I'm surprised to see someone on this island.",
          clip: 'Surprise',
          shot: 'over',
          voice: 'yuta_hello',
        },
        {
          by: 'inyo',
          text: 'Me too! I thought I was alone here.',
          face: 'surprised',
          clip: null,
          shot: 'inyo',
          voice: 'inyo_surprised',
        },
        { by: 'inyo', text: 'Who are you, old man?', clip: null, shot: 'inyo' },
        { text: "I'm Yuta.", clip: 'Nod', shot: 'close', voice: 'yuta_hm' },
        {
          text: 'And he is Kuma.',
          clip: 'Show',
          shot: 'over',
          cut: { to: 'kuma', after: 1.6 },
        },
        {
          by: 'inyo',
          text: "I'm Inyo. What are you doing here? Have you been here long?",
          face: 'happy',
          clip: null,
          shot: 'inyo',
          voice: 'inyo_hm',
        },
        {
          text: "Many years now. I've lost count.",
          clip: 'Shrug',
          shot: 'close',
          voice: 'yuta_hm',
        },
        {
          text: 'I came to see the Lost Woods. Nobody knew anything about this jungle, so I wanted to explore it.',
          clip: 'Tell',
          shot: 'close',
        },
        {
          text: "It's a beautiful place, but there is nobody to talk to.",
          clip: 'Talk',
          shot: 'over',
        },
        {
          by: 'inyo',
          text: 'And the bear? How did you find him?',
          face: 'surprised',
          clip: null,
          shot: 'inyo',
          voice: 'inyo_hm',
        },
        {
          text: 'He came to my door one morning, and I gave him some honey.',
          clip: 'Think',
          shot: 'close',
          voice: 'yuta_hm',
        },
        {
          text: 'Since then, he eats all my honey.',
          clip: 'Talk',
          shot: 'kuma',
        },
        {
          by: 'inyo',
          text: "Oh, that's nice!",
          face: 'happy',
          clip: null,
          shot: 'inyo',
          voice: 'inyo_glad',
        },
      ],
      choices: [],
      then: 'offer',
    },
    offer: {
      lines: [
        {
          text: "He is. But I'm old, and he is still young. I worry about him.",
          clip: 'Think',
          shot: 'close',
          voice: 'yuta_hm',
        },
        {
          text: "I want to go home, but I don't want to leave him here alone.",
          clip: 'Talk',
          shot: 'close',
        },
        {
          text: 'Would you take him with you, Inyo?',
          clip: 'Show',
          shot: 'over',
          cut: { to: 'kuma', after: 1.6 },
        },
      ],
      choices: [
        { label: "Yes, I'll take care of him.", to: 'task' },
        { label: 'I need to think about it.', to: 'later' },
      ],
    },
    later: {
      lines: [
        {
          text: 'Of course. Take your time.',
          clip: 'Nod',
          shot: 'over',
          voice: 'yuta_hm',
        },
      ],
      choices: [],
    },
    task: {
      lines: [
        {
          text: 'Thank you, Inyo. That makes me very happy.',
          clip: 'Thanks',
          shot: 'over',
          voice: 'yuta_hm',
        },
        {
          text: 'He needs to trust you first. Bring him {need} honeycombs. You can find them in the beehives up in the trees.',
          clip: 'Talk',
          shot: 'close',
        },
        {
          by: 'inyo',
          when: 'short',
          text: "{need} honeycombs. I'll find them!",
          face: 'happy',
          clip: null,
          shot: 'inyo',
          voice: 'inyo_glad',
        },
        {
          by: 'inyo',
          when: 'enough',
          text: 'I already have {need} honeycombs with me!',
          face: 'happy',
          clip: null,
          shot: 'inyo',
          voice: 'inyo_aha',
        },
      ],
      choices: [
        { label: 'Give them to Kuma.', to: 'give', when: 'enough' },
        { label: 'Keep them for now.', to: null, when: 'enough' },
      ],
    },
    back: {
      lines: [
        {
          text: "Hello, Inyo. It's good to see you again.",
          clip: 'Greet',
          shot: 'over',
          voice: 'yuta_hello',
        },
        {
          text: "You're back, Inyo. How are you?",
          clip: 'Talk',
          shot: 'over',
          voice: 'yuta_hm',
        },
      ], // one of these each visit
      choices: [
        { label: "I'll take care of Kuma.", to: 'task' },
        { label: 'I just came to say hi.', to: 'hi' },
      ],
    },
    hi: {
      lines: [
        {
          text: "That's kind of you. Come by any time.",
          clip: 'Nod',
          shot: 'over',
          voice: 'yuta_hm',
        },
      ],
      choices: [],
    },
    waiting: {
      lines: [
        {
          text: 'Hello, Inyo. Did you find the honeycombs?',
          clip: 'Greet',
          shot: 'over',
          voice: 'yuta_hello',
        },
        {
          text: "You're back. How is the search going?",
          clip: 'Talk',
          shot: 'over',
          voice: 'yuta_hm',
        },
      ], // one of these each visit
      choices: [
        { label: 'I have all {need}. Here, Kuma!', to: 'give', when: 'enough' },
        { label: 'Not yet. I have {count}.', to: 'still', when: 'short' },
        { label: 'I just came to say hi.', to: 'hi' },
      ],
    },
    still: {
      lines: [
        {
          text: "That's fine. There is a beehive in the trees not far from here.",
          clip: 'Tell',
          shot: 'over',
          voice: 'yuta_hm',
        },
      ],
      choices: [],
    },
    give: {
      lines: [
        {
          by: 'inyo',
          text: 'Here, Kuma. This is for you.',
          face: 'happy',
          clip: null,
          shot: 'kuma',
          voice: 'inyo_glad',
        },
        {
          text: 'Look at that. He likes you already.',
          clip: 'Talk',
          shot: 'kuma',
        },
        {
          text: 'Now Kuma will follow you everywhere.',
          clip: 'Show',
          shot: 'kuma',
          cut: { to: 'wide', after: 1.5 },
          voice: 'bear_grunt',
          callsKuma: true,
        },
        {
          text: "Take good care of him, Inyo. I'll stay one more day, and then I'll go home.",
          clip: 'Talk',
          shot: 'close',
        },
        {
          by: 'inyo',
          text: "I'll miss you, Yuta. Have a safe trip.",
          clip: null,
          shot: 'inyo',
        },
        {
          text: 'Thank you, Inyo.',
          clip: 'Thanks',
          shot: 'close',
          voice: 'yuta_hm',
        },
      ],
      choices: [],
      isGift: true,
    },
    leaving: {
      lines: [
        {
          text: "Hello, Inyo. I'm getting ready to go home. How is Kuma?",
          clip: 'Greet',
          shot: 'over',
          voice: 'yuta_hello',
        },
        {
          text: 'I leave soon, Inyo. Is Kuma eating well?',
          clip: 'Talk',
          shot: 'over',
          voice: 'yuta_hm',
        },
      ], // one of these each visit
      choices: [
        { label: "He's doing well.", to: 'well' },
        { label: 'I came to say goodbye.', to: 'goodbye' },
      ],
    },
    well: {
      lines: [
        {
          text: "I'm glad. Now I can go home without worrying.",
          clip: 'Nod',
          shot: 'close',
          voice: 'yuta_hm',
        },
      ],
      choices: [],
    },
    goodbye: {
      lines: [
        {
          text: 'Goodbye, Inyo. Thank you for everything.',
          clip: 'Greet',
          shot: 'over',
        },
      ],
      choices: [],
    },
  },
  opens: {
    new: 'first',
    met: 'back',
    agreed: 'waiting',
    leaving: 'leaving',
  },
} as const satisfies YutaTalkConfig;
