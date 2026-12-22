import type {
  ArrowInfo,
  CategoryInfo,
  CompanionInfo,
  GuideSection,
  OutfitInfo,
} from '../Types/inventory';
import { CALENDAR } from './calendar';

const COMPANION_ICONS = '/assets/textures/icons/companions';

export const INVENTORY_MENU = {
  gridColumns: 5,
  gridSlots: 20, // 5 × 4 tile grid
  listRows: 4, // card lists pad to the grid's four rows
  iconSize: 192, // px, baked tile icons
  bakeTimeout: 250, // ms, idle callback deadline per icon bake
  shrineColors: ['#7fb6ff', '#ff7a6a', '#8fdc8a'], // per region, key memory glyphs
  seasonNames: {
    spring: 'Spring',
    rain: 'Monsoon',
    autumn: 'Autumn',
    winter: 'Winter',
  },
  memoryIcons: [
    { words: ['lantern', 'lake'], icon: 'memory-lantern' },
    { words: ['leap', 'wind', 'ride'], icon: 'memory-wind' },
    { words: ['climb', 'peak', 'watch'], icon: 'memory-peak' },
    { words: ['path', 'feet'], icon: 'memory-path' },
    { words: ['pine'], icon: 'memory-pine' },
    { words: ['mark', 'carved'], icon: 'memory-mark' },
    { words: ['song'], icon: 'memory-song' },
    { words: ['hearth', 'smoke', 'bread'], icon: 'memory-hearth' },
  ],
  needsBow: {
    title: 'Needs the bow',
    text: 'Find the bow in a chest to use your arrows.',
  },
  steps: [
    'Find remnants',
    'Pass the trial',
    'Take the reward',
    'Lift the wall',
  ],
} as const;

export const INVENTORY_CATEGORIES: readonly CategoryInfo[] = [
  { id: 'journey', label: 'Journey', icon: 'category-journey', verb: null },
  { id: 'food', label: 'Food', icon: 'category-food', verb: 'Add to pot' },
  { id: 'arrows', label: 'Arrows', icon: 'category-arrows', verb: 'Equip' },
  {
    id: 'companions',
    label: 'Companions',
    icon: 'category-companions',
    verb: 'Equip',
  },
  { id: 'outfits', label: 'Outfits', icon: 'category-outfits', verb: 'Equip' },
  { id: 'guide', label: 'Guide', icon: 'category-guide', verb: null },
];

export const INVENTORY_ARROWS: readonly ArrowInfo[] = [
  {
    id: 'basic',
    name: 'Wind Arrow',
    blurb: 'A plain arrow that leaves a clean ribbon of wind.',
    earn: 'Your starting arrows.',
  },
  {
    id: 'lightning',
    name: 'Shock Arrow',
    blurb: 'Crackles with a jagged bolt all the way to the target.',
    earn: 'Open the Blue Shrine.',
  },
  {
    id: 'fire',
    name: 'Fire Arrow',
    blurb: 'Trails flame and embers as it flies.',
    earn: 'Open the Red Shrine.',
  },
  {
    id: 'poison',
    name: 'Venom Arrow',
    blurb: 'Leaves a drifting green haze behind it.',
    earn: 'Win the hurdle trial on Horo in the Green region.',
  },
];

export const INVENTORY_COMPANIONS: readonly CompanionInfo[] = [
  {
    id: 'mavi',
    name: 'Mavi',
    kind: 'Macaw',
    blurb: 'A loud, bright macaw who never stops looking.',
    earn: 'Mavi finds you after 400 m of travel.',
    icon: `${COMPANION_ICONS}/mavi.webp`,
    abilities: [
      {
        icon: 'ability-leaf',
        name: 'Forager',
        key: null,
        line: 'Every 2 minutes spots food nearby, calls out and marks it green on your map.',
      },
    ],
  },
  {
    id: 'reva',
    name: 'Reva',
    kind: 'Owl',
    blurb: 'A barn owl who keeps to your left wing.',
    earn: 'Reva finds you after 6 km of travel.',
    icon: `${COMPANION_ICONS}/reva.webp`,
    abilities: [
      {
        icon: 'ability-bat',
        name: 'Bat guard',
        key: null,
        line: 'Near a bat swarm she asks Hunt or Stay. On Hunt her dive breaks their charge and takes one bat.',
      },
    ],
  },
  {
    id: 'shio',
    name: 'Shio',
    kind: 'Otter',
    blurb: 'A river otter, as happy in the water as he is on land.',
    earn: 'Shio finds you after you swim 2 km.',
    icon: `${COMPANION_ICONS}/shio.webp`,
    abilities: [
      {
        icon: 'ability-shore',
        name: 'Swimmer',
        key: null,
        line: 'Swims beside you wherever you go in the water.',
      },
      {
        icon: 'ability-bow',
        name: 'Koi hunter',
        key: 'R',
        line: 'Near koi, send him: he dives under and takes one for you to collect.',
      },
    ],
  },
  {
    id: 'kiro',
    name: 'Kiro',
    kind: 'Wolf',
    blurb: 'A wolf you spared. He follows on foot.',
    earn: 'Defeat a wild wolf in the woods. While it lies wounded, give it 1 Rabbit Meat to tame it. Only the first wolf you spare will follow you.',
    icon: `${COMPANION_ICONS}/kiro.webp`,
    abilities: [
      {
        icon: 'ability-shield',
        name: 'Guard',
        key: null,
        line: 'When a wild wolf attacks, Kiro pins it so your arrow can land.',
      },
      {
        icon: 'ability-bow',
        name: 'Hunter',
        key: 'R',
        line: 'Bow out near a rabbit, crab or turtle and send him: he brings the catch.',
      },
      {
        icon: 'ability-shore',
        name: 'Waits at the shore',
        key: null,
        line: "He won't swim. Take the boat and he waits, then finds you again.",
      },
    ],
  },
  {
    id: 'horo',
    name: 'Horo',
    kind: 'Horse',
    blurb: 'A grey horse who carries you over the island.',
    earn: 'Red Shrine Trial. In the Red Shrine’s region, glide off the hill through all 8 rings in one flight, land on the spire and open its chest.',
    icon: `${COMPANION_ICONS}/horo.webp`,
    abilities: [
      {
        icon: 'map-horse',
        name: 'Ride',
        key: 'F',
        line: 'Gallops far longer than you can run, and jumps on the way.',
      },
      {
        icon: 'ability-shore',
        name: 'Swimmer',
        key: null,
        line: 'Carries you across rivers and deep water.',
      },
      {
        icon: 'ability-leaf',
        name: 'Comes when called',
        key: 'X',
        line: 'Whistle and he finds his way to you.',
      },
    ],
  },
];

export const INVENTORY_OUTFITS: readonly OutfitInfo[] = [
  {
    id: 'sunny',
    text: 'The look you set out in, worn soft by the road. Sturdy shorts and a brimmed hat keep the sun and the brambles off.',
    tag: 'Starter',
    earn: 'Your starting outfit.',
  },
  {
    id: 'spring',
    text: 'Blossom pink, stitched the morning the first petals fell. Light enough for long walks through the meadows.',
    tag: 'Season',
    earn: 'Live through a full spring.',
  },
  {
    id: 'reva',
    text: 'Feather-brown, cut to match a barn owl. Quiet on the feet and warm on cold nights.',
    tag: 'Companion',
    earn: 'Reva the owl finds you after 6 km of travel.',
  },
  {
    id: 'monsoon',
    text: 'Waxed teal that sheds the heaviest rain. The seams are sealed with river-pine resin.',
    tag: 'Season',
    earn: 'Live through a full monsoon.',
  },
  {
    id: 'autumn',
    text: 'Burnt orange, the colour of a falling maple leaf. Thick cloth for the first cold mornings.',
    tag: 'Season',
    earn: 'Live through a full autumn.',
  },
  {
    id: 'winter',
    text: 'Frost-grey wool lined against the cold. A bright collar keeps you easy to spot in the snow.',
    tag: 'Season',
    earn: 'Live through a full winter.',
  },
  {
    id: 'bloodmoon',
    text: 'Woven under a red sky. The dark cloth drinks the light and the trim glows like embers.',
    tag: 'Event',
    earn: `Be outside under a blood moon (spring, day ${String(CALENDAR.fullMoonDay)}, odd years).`,
  },
  {
    id: 'aurora',
    text: 'Threads that shimmer like the northern lights, woven from a single night of green sky.',
    tag: 'Event',
    earn: `Watch the aurora on winter day ${String(CALENDAR.fullMoonDay)}.`,
  },
  {
    id: 'mavi',
    text: 'Dyed in the colours of a loud, bright macaw. Impossible to lose in the deepest woods.',
    tag: 'Companion',
    earn: 'Mavi the macaw finds you after 400 m of travel.',
  },
  {
    id: 'kiro',
    text: 'Storm-grey quilted cloth with a snowy fur collar and paw prints stitched on. Worn by the one a wild wolf chose to follow.',
    tag: 'Companion',
    earn: 'Tame a wild wolf. Bring one down with arrows, then offer it Rabbit Meat.',
  },
  {
    id: 'trailrider',
    text: 'Saddle-brown leather over worn denim, with little horses stitched in gold thread. Made for long days on horseback.',
    tag: 'Explorer',
    earn: 'Open the chest on a hilltop east of the Red Shrine.',
  },
  {
    id: 'jungle',
    text: 'Leaf-green and cut for climbing. Every pocket holds a story from the green region.',
    tag: 'Explorer',
    earn: 'Travel 20 km on foot.',
  },
  {
    id: 'blackmagic',
    text: 'Midnight cloth stitched with violet thread.',
    tag: 'Finale',
    earn: 'Lift every veil: wake all three shrines.',
  },
];

export const INVENTORY_GUIDE: readonly GuideSection[] = [
  {
    id: 'Survival',
    icon: 'medal-survival',
    rules: [
      {
        name: 'Hearts and food',
        learn: 'always',
        hint: '',
        rule: 'Food heals hearts, and cooked dishes heal more than raw food.',
        keys: [['I', 'Open the Food tab']],
        more: 'Every food shows its heal value. Cook in the Food tab of the Inventory, no campfire needed.',
        at: 'From the start',
      },
      {
        name: 'Cooking',
        learn: 'always',
        hint: '',
        rule: 'Put ingredients in the pot in the Food tab to cook a dish.',
        keys: [['I', 'Food tab']],
        more: 'Dishes stack. Cook a Goldcap mushroom for a seventh, golden heart.',
        at: 'From the start',
      },
      {
        name: 'Torch',
        learn: 'always',
        hint: '',
        rule: 'Inyo lights her torch at dusk and puts it away at dawn.',
        keys: [['T', 'Light or put away']],
        more: 'She puts it away for the bow, swimming, boats and gliding, and lights it again once her hands are free.',
        at: 'From the start',
      },
      {
        name: 'Falling',
        learn: 'fell',
        hint: 'Lose all your hearts',
        rule: 'At zero hearts you wake beside the shrine of the land you fell in, hearts full.',
        keys: [],
        more: 'You keep everything you carry. A golden heart does not come back with you.',
        at: 'First time you fell',
      },
    ],
  },
  {
    id: 'Creatures',
    icon: 'medal-creatures',
    rules: [
      {
        name: 'Wolves: tame or finish',
        learn: 'wolf',
        hint: 'Meet a wild wolf',
        rule: 'A downed wolf lies alive. Offer Rabbit Meat to tame it before it dies.',
        keys: [['F', 'Finish']],
        more: 'Three bites take Inyo down. A clean arrow lands best when the wolf is close or pinned.',
        at: 'First wild wolf',
      },
      {
        name: 'Kiro',
        learn: 'kiro',
        hint: 'Spare a wolf',
        rule: 'Talk to Kiro to send him at a wolf or tell him to stay.',
        keys: [],
        more: 'Kiro never kills. A second bite pins the wolf so your arrow can end it.',
        at: 'Kiro joined',
      },
      {
        name: 'Bat swarms',
        learn: 'bats',
        hint: 'Meet a bat swarm',
        rule: 'Bats roost in the deep woods. Each arrow kind breaks a swarm its own way.',
        keys: [['V', 'Switch arrows']],
        more: 'A wind arrow takes one bat, lightning chains, fire bursts, venom leaves a cloud.',
        at: 'First bat swarm',
      },
    ],
  },
  {
    id: 'Companions',
    icon: 'category-companions',
    rules: [
      {
        name: 'One companion per day',
        learn: 'secondCompanion',
        hint: 'Meet a second companion',
        rule: 'One companion comes with you at a time. An Equip holds for the rest of the game day.',
        keys: [['I', 'Companions tab']],
        more: 'The first companion you meet comes out on its own. Meeting a new one never swaps them.',
        at: 'Second companion met',
      },
      {
        name: 'Reva the owl',
        learn: 'reva',
        hint: 'Travel far',
        rule: 'Reva meets bat swarms with you. She asks Hunt or Stay.',
        keys: [],
        more: 'On Hunt her dive breaks their charge and takes one bat.',
        at: 'Reva joined',
      },
      {
        name: 'Mavi the macaw',
        learn: 'mavi',
        hint: 'Travel a little',
        rule: 'Mavi races ahead when you sprint.',
        keys: [],
        more: 'A loud, bright guide on long runs.',
        at: 'Mavi joined',
      },
    ],
  },
  {
    id: 'Travel',
    icon: 'medal-travel',
    rules: [
      {
        name: 'Boat',
        learn: 'boat',
        hint: 'Find a boat on a shore',
        rule: 'Paddle a boat to reach keys on lakes and islands.',
        keys: [
          ['E', 'Board'],
          ['W A S D', 'Paddle'],
        ],
        more: 'No sprint on water. Leave the boat at any shore.',
        at: 'Near the first boat',
      },
      {
        name: 'Glider',
        learn: 'glide',
        hint: 'Earn the glider',
        rule: 'Open the glider in the air with at least 8 m of ground below you.',
        keys: [
          ['G', 'Glide'],
          ['Space', 'Jump first'],
        ],
        more: 'Too close to the ground and it will not open. Jump from a ledge or a peak.',
        at: 'First glide',
      },
      {
        name: 'Binoculars',
        learn: 'scope',
        hint: 'Open the chest near the first shore',
        rule: 'Look far with the binoculars, pin what you see on the map, and find animals by their heat.',
        keys: [
          ['C', 'Look or put away'],
          ['Scroll', 'Zoom'],
          ['Click', 'Place or take a pin'],
          ['H', 'Heat view'],
        ],
        more: 'You need both feet on land and the bow put away. A hit makes you lower them.',
        at: 'First found',
      },
      {
        name: 'Key routes',
        learn: 'route',
        hint: 'Follow the needle to a far key',
        rule: 'The needle points to the nearest key, and the line under it says how to reach it: by boat, glider or climbing.',
        keys: [],
        more: 'Keys with no route word are reached on foot.',
        at: 'First key with a route',
      },
    ],
  },
  {
    id: 'Trials',
    icon: 'medal-trials',
    rules: [
      {
        name: 'Every trial is new',
        learn: 'trial',
        hint: 'Enter a shrine',
        rule: 'Each shrine trial changes every time you enter, so learn the rule, not the answer.',
        keys: [],
        more: 'The reward waits on the platform once the trial is solved. Claim it before you leave: walk out without it and the trial begins again, on a new path.',
        at: 'First shrine',
      },
      {
        name: 'Blue: Remembered Path',
        learn: 'trial',
        hint: 'Enter the Blue shrine',
        rule: 'Walk the path as it was shown. Run out of tries and the path changes.',
        keys: [],
        more: 'On the last try a warning says so. Recall the path at the memory terminal as often as you like.',
        at: 'Blue shrine',
      },
    ],
  },
];
