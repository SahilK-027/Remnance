import type {
  ArrowInfo,
  CategoryInfo,
  CompanionInfo,
  GuideRule,
  GuideSection,
  OutfitInfo,
  WeaponInfo,
} from '../Types/inventory';
import { BEAR } from './bear';
import { BONKIES } from './bonkies';
import { CALENDAR } from './calendar';
import { SHRINE_KEYS } from './shrineKeys';

const COMPANION_ICONS = '/assets/textures/icons/companions';

export const INVENTORY_MENU = {
  gridColumns: 4,
  outfitColumns: 5,
  albumColumns: 3,
  iconSize: 192, // px, baked tile icons
  bakeTimeout: 250,
  shrineColors: ['#7fb6ff', '#ff7a6a', '#8fdc8a'],
  seasonNames: {
    spring: 'Spring',
    rain: 'Monsoon',
    autumn: 'Autumn',
    winter: 'Winter',
  },
  emptyAlbum: {
    title: 'No photos yet',
    text: 'Press C in the game to take a photo.',
  },
  swordPush: 'Medium',
  bonePush: 'Strong',
  stickNoSpin: 'Only the sword can spin.',
  headshot: 'An arrow to the head beats a wolf in 1 hit.',
  spinPrey: 'It defeats a deer, bat or bee in 1 hit.',
  oneArrowPrey: ['Rabbit', 'Duck', 'Koi'],
  arrowArt: '/assets/textures/icons/arrows/{kind}.webp',
  steps: [
    `Find ${String(SHRINE_KEYS.perRegion)} keys`,
    'Complete the trial',
    'Activate the shrine',
    'Next region opens',
  ],
  lastStep: 'Story complete', // instead of the last one, for the shrine that opens no region
} as const;

export const INVENTORY_CATEGORIES: readonly CategoryInfo[] = [
  { id: 'journey', label: 'Journey', icon: 'category-journey', verb: null },
  { id: 'food', label: 'Food', icon: 'category-food', verb: 'Add to pot' },
  { id: 'weapons', label: 'Weapons', icon: 'category-weapons', verb: 'Equip' },
  {
    id: 'companions',
    label: 'Companions',
    icon: 'category-companions',
    verb: 'Equip',
  },
  {
    id: 'outfits',
    label: 'Outfits and masks',
    icon: 'category-outfits',
    verb: 'Equip',
  },
  { id: 'guide', label: 'Guide', icon: 'category-guide', verb: null },
  { id: 'album', label: 'Album', icon: 'category-album', verb: 'View large' },
];

const BONE_INFO: WeaponInfo = {
  id: 'bone',
  range: 'close',
  earn: [
    'How to find',
    'Beat a Bonkie and pick up its bone. They guard the chests at the dinosaur bones.',
  ],
};

const BONKIES_RULE: GuideRule = {
  name: 'Bonkies',
  learn: 'always',
  hint: '',
  rule: 'Two skeletons guard the chest at each set of dinosaur bones.',
  keys: [['E', 'Pick up a bone']],
  steps: [
    'They rise from the ground when you come close, on foot or riding.',
    'Defeat both to open the chest.',
    'A defeated Bonkie drops its bone. You can use it as a weapon.',
  ],
};

export const INVENTORY_WEAPONS: readonly WeaponInfo[] = [
  {
    id: 'stick',
    range: 'close',
    earn: [
      'How to find',
      'Look on the ground in the woods of Stillwater Vale.',
    ],
  },
  ...(BONKIES.isOn ? [BONE_INFO] : []),
  {
    id: 'sword',
    range: 'close',
    earn: ['How to unlock', 'Complete the Red Shrine.'],
  },
  {
    id: 'bow',
    range: 'long',
    earn: [
      'How to unlock',
      'Beat the wolf near the Blue Shrine, then open the chest.',
    ],
  },
];

export const INVENTORY_ARROWS: readonly ArrowInfo[] = [
  {
    id: 'basic',
    name: 'Wind Arrow',
    blurb: 'A normal arrow. Best against single animals.',
    bats: '1',
    earn: 'Your starting arrows.',
  },
  {
    id: 'lightning',
    name: 'Lightning Arrow',
    blurb: 'Jumps between bats and defeats half of the group.',
    bats: 'Half',
    earn: 'Complete the Blue Shrine.',
  },
  {
    id: 'fire',
    name: 'Fire Arrow',
    blurb: 'Explodes and defeats a whole group of bats or bees.',
    bats: 'All',
    earn: 'Open the chest in the woods north-east of the Red Shrine.',
  },
  {
    id: 'poison',
    name: 'Poison Arrow',
    blurb: 'Defeats a deer, or half of a group of bats or bees.',
    bats: 'Half',
    earn: 'Complete the hurdle trial in Moss Woods.',
  },
];

export const INVENTORY_COMPANIONS: readonly CompanionInfo[] = [
  {
    id: 'mavi',
    name: 'Mavi',
    kind: 'Macaw',
    personality: 'Always hungry. She is no fighter, but she never misses food.',
    earn: 'Travel 400 m.',
    icon: `${COMPANION_ICONS}/mavi.webp`,
    abilities: [
      {
        icon: 'ability-leaf',
        name: 'Finds food',
        key: null,
        line: 'Every 2 minutes, marks nearby food green on your map.',
      },
    ],
  },
  {
    id: 'reva',
    name: 'Reva',
    kind: 'Owl',
    personality: 'Small but brave. She is not afraid of any bat.',
    earn: 'Travel 6 km.',
    icon: `${COMPANION_ICONS}/reva.webp`,
    abilities: [
      {
        icon: 'ability-bat',
        name: 'Keeps bats busy',
        key: null,
        line: 'When bats attack, the whole group chases her for 20 seconds. Once in each fight.',
      },
    ],
  },
  {
    id: 'shio',
    name: 'Shio',
    kind: 'Otter',
    personality: 'Playful and quick. He is happiest in the water.',
    earn: 'Swim 2 km.',
    icon: `${COMPANION_ICONS}/shio.webp`,
    abilities: [
      {
        icon: 'ability-shore',
        name: 'Swims with you',
        key: null,
        line: 'Follows you on land and in water.',
      },
      {
        icon: 'ability-bow',
        name: 'Catches koi',
        key: 'R',
        line: 'When koi are near, send him to catch one.',
      },
    ],
  },
  {
    id: 'kiro',
    name: 'Kiro',
    kind: 'Wolf',
    personality: 'Fearless in a fight, but very scared of water.',
    earn: 'Defeat a wild wolf, then press E next to it to tame it.',
    icon: `${COMPANION_ICONS}/kiro.webp`,
    abilities: [
      {
        icon: 'ability-shield',
        name: 'Protects you',
        key: null,
        line: 'Keeps one wolf or Bonkie near you busy. Only you can defeat it.',
      },
      {
        icon: 'ability-bow',
        name: 'Hunts',
        key: 'R',
        line: 'When an animal is marked, send him to hunt it.',
      },
      {
        icon: 'ability-shore',
        name: 'Cannot swim',
        key: null,
        line: 'Waits on the shore, then finds you again.',
      },
    ],
  },
  {
    id: 'horo',
    name: 'Horo',
    kind: 'Horse',
    personality: 'Shy, and scared of heights and fights. He loves to run.',
    earn: 'Complete the ring trial in Akane Hills.',
    icon: `${COMPANION_ICONS}/horo.webp`,
    abilities: [
      {
        icon: 'map-horse',
        name: 'Ride',
        key: 'F',
        line: 'Fast enough to outrun wolves. He can jump.',
      },
      {
        icon: 'ability-shore',
        name: 'Swims',
        key: null,
        line: 'Carries you across deep water.',
      },
      {
        icon: 'ability-leaf',
        name: 'Comes to you',
        key: 'X',
        line: 'Whistle to call him.',
      },
    ],
  },
  {
    id: 'kuma',
    name: 'Kuma',
    kind: 'Bear',
    personality:
      'Brave, a bit clumsy and never in a hurry, unless he smells honey.',
    earn: 'Meet Yuta in Moss Woods and bring honeycombs.',
    icon: `${COMPANION_ICONS}/kuma.webp`,
    abilities: [
      {
        icon: 'map-horse',
        name: 'Ride',
        key: 'F',
        line: 'Slower than Horo, but fighting does not scare him.',
      },
      {
        icon: 'ability-shield',
        name: 'Attacks',
        key: 'Space',
        line: 'Press while riding. Three hits defeat a wolf.',
      },
      {
        icon: 'ability-leaf',
        name: 'Protects you',
        key: null,
        line: 'On foot, he follows you and keeps one enemy near you busy.',
      },
    ],
  },
];

export const INVENTORY_OUTFITS: readonly OutfitInfo[] = [
  {
    id: 'sunny',
    text: 'Shorts and a hat with a wide brim.',
    tag: 'Starter',
    earn: 'Your starting outfit.',
  },
  {
    id: 'spring',
    text: 'A light pink outfit for spring.',
    tag: 'Season',
    earn: 'Play through a full spring.',
  },
  {
    id: 'reva',
    text: 'A brown outfit in the colours of Reva the owl.',
    tag: 'Companion',
    earn: 'Travel 6 km to meet Reva.',
  },
  {
    id: 'monsoon',
    text: 'A teal rain outfit.',
    tag: 'Season',
    earn: 'Play through a full monsoon.',
  },
  {
    id: 'autumn',
    text: 'A warm orange outfit for autumn.',
    tag: 'Season',
    earn: 'Play through a full autumn.',
  },
  {
    id: 'winter',
    text: 'A grey wool outfit with a bright collar.',
    tag: 'Season',
    earn: 'Play through a full winter.',
  },
  {
    id: 'bloodmoon',
    text: 'A dark outfit with glowing red edges.',
    tag: 'Event',
    earn: `Be outside during a blood moon: spring, day ${String(CALENDAR.fullMoonDay)}, odd years.`,
  },
  {
    id: 'aurora',
    text: 'An outfit in the colours of the northern lights.',
    tag: 'Event',
    earn: `Be outside during the aurora: winter, day ${String(CALENDAR.fullMoonDay)}.`,
  },
  {
    id: 'mavi',
    text: 'A bright outfit in the colours of Mavi the macaw.',
    tag: 'Companion',
    earn: 'Travel 400 m to meet Mavi.',
  },
  {
    id: 'kiro',
    text: 'A warm outfit with a fur collar and paw prints.',
    tag: 'Companion',
    earn: 'Tame a wild wolf.',
  },
  {
    id: 'trailrider',
    text: 'A brown leather and denim riding outfit.',
    tag: 'Explorer',
    earn: 'Open the chest under the dinosaur bones in Akane Hills.',
  },
  {
    id: 'jungle',
    text: 'A leaf-green explorer outfit.',
    tag: 'Explorer',
    earn: 'Walk 20 km.',
  },
  {
    id: 'blackmagic',
    text: 'A dark outfit with violet details.',
    tag: 'Finale',
    earn: 'Complete all three shrines.',
  },
];

export const INVENTORY_GUIDE: readonly GuideSection[] = [
  {
    id: 'Getting started',
    icon: 'category-journey',
    rules: [
      {
        name: 'Your goal',
        learn: 'always',
        hint: '',
        rule: 'Complete the three shrines to finish the story.',
        keys: [],
        steps: [
          `Find the ${String(SHRINE_KEYS.perRegion)} keys in your region.`,
          'Go to the shrine and complete its trial.',
          'Activate the shrine. The next region opens.',
          'The Blue Shrine gives Lightning Arrows, the Red Shrine a sword.',
        ],
      },
      {
        name: 'Finding keys',
        learn: 'always',
        hint: '',
        rule: 'The arrow at the top left points to the nearest key.',
        keys: [],
        steps: [
          'Follow the arrow. The number is the distance.',
          'The text under it says where the key is.',
          'To follow a different key, pick it on the Journey page.',
        ],
      },
      {
        name: 'Side quests',
        learn: 'always',
        hint: '',
        rule: 'Side quests give you tools, arrows and companions.',
        keys: [['I', 'Open the Inventory']],
        steps: [
          'Pick a side quest on the Journey page to see what to do.',
          'Click Show on map to see where it starts.',
        ],
      },
      {
        name: 'Levels',
        learn: 'always',
        hint: '',
        rule: 'Your level shows how much of the game you have done.',
        keys: [['L', 'Show your progress']],
        steps: [
          'Shrines, keys, quests, exploring and more raise your level.',
          'You get a new badge at levels 21, 41, 61, 81 and 100.',
          'Only the island counts as explored, not the sea around it.',
          'Do everything to reach level 100 and get the Legendary badge.',
        ],
      },
      {
        name: 'Map',
        learn: 'always',
        hint: '',
        rule: 'The map shows open regions, trials and your markers.',
        keys: [['M', 'Open the map']],
        steps: [
          'Click the map to place a marker.',
          'Click a marker to remove it.',
        ],
      },
      {
        name: 'Seasons',
        learn: 'always',
        hint: '',
        rule: 'The season changes every 3 game days.',
        keys: [],
        steps: [
          'Play through a full season to earn its outfit.',
          'Open the calendar next to the minimap to see special nights.',
        ],
      },
    ],
  },
  {
    id: 'Survival',
    icon: 'medal-survival',
    rules: [
      {
        name: 'Hearts',
        learn: 'always',
        hint: '',
        rule: 'You lose hearts when you are hit or fall far.',
        keys: [],
        steps: [
          'Press 1 to eat. Press Q to choose the food.',
          'Hearts also refill slowly when you are safe.',
          'With no hearts left, you wake up where you last opened the game.',
          'In a shrine, you wake up at its entrance.',
          'You always keep your items.',
        ],
      },
      {
        name: 'Cooking',
        learn: 'always',
        hint: '',
        rule: 'Cooked food heals more than raw food.',
        keys: [['I', 'Open the Inventory']],
        steps: [
          'Open the Food page in the Inventory.',
          'Click up to 5 foods to put them in the pot.',
          'Press Cook. Some foods also give a boost.',
        ],
      },
      {
        name: 'Golden heart',
        learn: 'always',
        hint: '',
        rule: 'An extra heart that takes damage first.',
        keys: [],
        steps: [
          'Find a Goldcap. Each region has one, and so do two chests.',
          'Cook it and eat the dish to fill the golden heart.',
        ],
      },
      {
        name: 'Tool wheel',
        learn: 'always',
        hint: '',
        rule: 'Tools, map and inventory in one place. The game pauses.',
        keys: [
          ['Tab', 'Open or close'],
          ['A D', 'Choose, or use the mouse'],
          ['Enter', 'Use, or click'],
        ],
        steps: [
          'Most tools with a lock are in chests around the island.',
          'Your first stick lies on the ground in Stillwater Vale.',
        ],
      },
      {
        name: 'Torch',
        learn: 'always',
        hint: '',
        rule: 'Inyo lights her torch at dusk and puts it away at dawn.',
        keys: [['T', 'Torch on or off']],
        steps: [
          'She also puts it away when she needs both hands.',
          'With a weapon out, T puts it away and shows the torch.',
        ],
      },
    ],
  },
  {
    id: 'Travel',
    icon: 'medal-travel',
    rules: [
      {
        name: 'Boat',
        learn: 'always',
        hint: '',
        rule: 'Use a boat to cross lakes and rivers.',
        keys: [
          ['F', 'Get in or out'],
          ['W S', 'Forward and back'],
          ['A D', 'Steer'],
        ],
        steps: [
          'Stand next to the boat and press F.',
          'Press F again at any shore to leave.',
          'You can shoot the bow from the boat. It slows to a stop while you stand up to aim.',
        ],
      },
      {
        name: 'Paraglider',
        learn: 'always',
        hint: '',
        rule: 'Glide down from high places. It slowly uses stamina.',
        keys: [
          ['G', 'Open or close'],
          ['A D', 'Steer'],
        ],
        steps: [
          'Jump from a hill or ledge and press G.',
          'You can also press G on flat ground for a short flight.',
          'It puts your weapon away. You get it back when you land.',
          'After landing, wait for it to be ready again.',
        ],
      },
      {
        name: 'Horo the horse',
        learn: 'always',
        hint: '',
        rule: 'Ride Horo to travel faster and cross water.',
        keys: [
          ['F', 'Get on or off'],
          ['X', 'Call Horo'],
          ['Shift', 'Gallop'],
          ['Space', 'Jump'],
        ],
        steps: [
          'Win him in the ring trial in Akane Hills.',
          'Equip him on the Companions page in the Inventory.',
          'Call him with X. He comes to you.',
        ],
      },
      {
        name: 'Binoculars',
        learn: 'always',
        hint: '',
        rule: 'See far away and mark places on your map.',
        keys: [
          ['B', 'Look or put away'],
          ['Scroll', 'Zoom'],
          ['Click', 'Add or remove a marker'],
          ['H', 'Heat view'],
        ],
        steps: [
          'Find them in the chest under the dinosaur bones in Stillwater Vale.',
          'Heat view makes animals easy to see.',
          'Opening them puts your weapon away. Stop aiming first.',
        ],
      },
    ],
  },
  {
    id: 'Animals',
    icon: 'medal-creatures',
    rules: [
      {
        name: 'Bow and arrows',
        learn: 'always',
        hint: '',
        rule: 'For hunting and fighting from far. Find it in a chest.',
        keys: [
          ['U', 'Switch to the bow'],
          ['Y', 'Take out the bow'],
          ['Y', 'Aim, or hold right-click'],
          ['Esc', 'Put the bow away'],
          ['Click', 'Shoot, or press Space'],
          ['V', 'Change arrows'],
        ],
        steps: [
          'Press U to switch to the bow, and Y to take it out.',
          'Press Y again to aim, then click or press Space to shoot.',
          'Press V to change arrows. Press it again for the next one.',
        ],
      },
      {
        name: 'Sword',
        learn: 'always',
        hint: '',
        rule: 'For fighting up close. Complete the Red Shrine to get it.',
        keys: [
          ['Y', 'Take out the sword'],
          ['Mouse', 'Look around'],
          ['Click', 'Attack, or press Y'],
          ['Hold', 'Spin when you let go'],
          ['U', 'Switch weapon'],
          ['Esc', 'Put the sword away'],
        ],
        steps: [
          'Take it out before a fight. The mouse then turns the view.',
          'Get close, then click or press Y up to three times in a row.',
          'A spin uses half your stamina and counts as two attacks.',
          'Three attacks defeat a wolf. Two defeat a bat or bee.',
          'It cannot reach small animals. Use the bow for those.',
          'The stick and the bone work the same way, but cannot spin.',
        ],
      },
      {
        name: 'Hunting',
        learn: 'always',
        hint: '',
        rule: 'Animals give meat and fish for cooking.',
        keys: [['E', 'Pick up']],
        steps: [
          'Move slowly. Most animals run or fly away.',
          'Shoot the animal, then press E to pick up the food.',
        ],
      },
      {
        name: 'Wolves',
        learn: 'always',
        hint: '',
        rule: 'Wolves attack in the woods. Three bites take all your hearts.',
        keys: [['E', 'Tame']],
        steps: [
          'An arrow in the head defeats a wolf. In the body it takes two.',
          'Wolves move while you aim. Aim a little ahead of them.',
          'After two hits, a wolf jumps back, then bites. Move aside.',
          'Arrows and spins do double damage while it leaps.',
          'Arrows from far away only hurt it a little.',
          'A scared wolf backs away. If you follow it, it bites.',
          'To tame a defeated wolf, press E next to it.',
          'It becomes your companion, Kiro. You can tame only one.',
          'If you leave it, it gets up again after half a game day.',
        ],
      },
      ...(BONKIES.isOn ? [BONKIES_RULE] : []),
      {
        name: 'Bats',
        learn: 'always',
        hint: '',
        rule: 'Bats attack in groups in the deep woods.',
        keys: [['V', 'Change arrows']],
        steps: [
          'A Wind arrow defeats one bat.',
          'A Lightning arrow jumps between bats and defeats half of the group.',
          'A Poison arrow leaves a cloud that defeats half of the group.',
          'A Fire arrow explodes and defeats the whole group.',
        ],
      },
      {
        name: 'Bees',
        learn: 'always',
        hint: '',
        rule: 'Bees attack together if you go near their hive.',
        keys: [['E', 'Pick up the honey']],
        steps: [
          'Run away or swim to escape.',
          'Shoot the hive down to collect honey.',
        ],
      },
    ],
  },
  {
    id: 'Companions',
    icon: 'category-companions',
    rules: [
      {
        name: 'Choosing a companion',
        learn: 'always',
        hint: '',
        rule: 'One companion comes with you each game day.',
        keys: [['I', 'Open the Inventory']],
        steps: [
          'Pick one on the Companions page.',
          'You can choose again the next day.',
          'To play alone, unequip your companion at any time.',
          'A new companion can be equipped right away.',
        ],
      },
      {
        name: 'Mavi the macaw',
        learn: 'mavi',
        hint: 'Travel 400 m',
        rule: 'Mavi finds food for you.',
        keys: [],
        steps: [
          'Every 2 minutes, Mavi marks food on your map.',
          'Follow the green marker to collect it.',
        ],
      },
      {
        name: 'Reva the owl',
        learn: 'reva',
        hint: 'Travel 6 km',
        rule: 'Reva keeps bats away from you.',
        keys: [],
        steps: [
          'When bats come close, she flies into the group by herself.',
          'The whole group then chases her for 20 seconds.',
          'She does this once in each fight, also while you ride.',
          'She does not defeat bats. Hit or shoot them in that time.',
        ],
      },
      {
        name: 'Shio the otter',
        learn: 'shio',
        hint: 'Swim 2 km',
        rule: 'Shio catches koi for you.',
        keys: [
          ['R', 'Send Shio'],
          ['E', 'Pick up the koi'],
        ],
        steps: [
          'Go near koi. A paw marks one.',
          'Press R to send him. Press R again to call him back.',
          'He brings the koi to you. Press E to pick it up.',
        ],
      },
      {
        name: 'Kiro the wolf',
        learn: 'kiro',
        hint: 'Press E next to a hurt wolf to tame it',
        rule: 'Kiro hunts for you and protects you.',
        keys: [
          ['R', 'Send Kiro to hunt'],
          ['E', 'Heal'],
        ],
        steps: [
          'When a wolf or Bonkie comes near, he goes for it by himself.',
          'That enemy then fights him and not you, one at a time.',
          'He leaves the enemy with the red arrow to you.',
          'He never defeats an enemy. Only you can.',
          'When a paw marks an animal, press R. He hunts it for you.',
          'His hearts show the bites he can take. With none, he rests.',
          'While he rests, press E next to him to heal him.',
        ],
      },
      {
        name: 'Kuma the bear',
        learn: 'kuma',
        hint: 'Bring Yuta 10 honeycombs',
        rule: 'Ride Kuma to travel and to fight. On foot, he protects you.',
        keys: [
          ['F', 'Get on or off'],
          ['Space', 'Attack'],
          ['Shift', 'Run'],
        ],
        steps: [
          'He follows you. Press F next to him to ride.',
          'Press Space to attack. Three hits defeat a wolf.',
          'While you ride, enemies hurt Kuma and not you.',
          'Press F to get off at any time, even in a fight.',
          'On foot, he keeps one enemy busy, but only you can defeat it.',
          'His hearts show the bites he can take.',
          `With none, he rests for ${String(BEAR.combat.knockDown.time)} seconds. Enemies can then hurt you.`,
        ],
      },
    ],
  },
  {
    id: 'Trials',
    icon: 'medal-trials',
    rules: [
      {
        name: 'Hidden Path Trial',
        learn: 'always',
        hint: '',
        rule: 'Blue Shrine. Remember the safe path and walk it.',
        keys: [],
        steps: [
          'Use the terminal to see the safe tiles.',
          'You see them once for each try. Looking again uses one try.',
          'When they disappear, start at the light beam.',
          'A wrong tile sends you back. When no tries are left, the path changes.',
        ],
      },
      {
        name: 'Archery Trial',
        learn: 'always',
        hint: '',
        rule: 'Red Shrine. Score 75 points with 10 arrows.',
        keys: [],
        steps: [
          'Use the terminal to start, then stand on the mark.',
          'Use any arrows you have.',
          'Wind pushes arrows sideways. Aim against it.',
          'The wind changes after every arrow.',
        ],
      },
      {
        name: 'Maze Trial',
        learn: 'always',
        hint: '',
        rule: 'Green Shrine. Find the button in the middle of the maze.',
        keys: [['Z', 'Look at the map']],
        steps: [
          'Use the terminal. The map shows for 8 seconds, then the gates open.',
          'You can look at the map once more inside.',
          'If you leave the maze or fall into poison, the gates close. Use the terminal for a new maze.',
          'Press the button, then activate the shrine.',
        ],
      },
      {
        name: 'Ring Trial',
        learn: 'always',
        hint: '',
        rule: 'Akane Hills. Win Horo the horse.',
        keys: [['G', 'Glide']],
        steps: [
          'Go to the ring trial marker on your map.',
          'Glide off the hill through all 8 rings in one flight.',
          'Land on the rock tower and open the chest.',
        ],
      },
      {
        name: 'Hurdle Trial',
        learn: 'always',
        hint: '',
        rule: 'Moss Woods. Win the Poison Arrow.',
        keys: [
          ['Shift', 'Gallop'],
          ['Space', 'Jump'],
        ],
        steps: [
          'Equip Horo and ride him to the start gate.',
          'Jump all 10 hurdles in 50 seconds, in any order.',
          'Open the chest by the flag.',
        ],
      },
    ],
  },
];
