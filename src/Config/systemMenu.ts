import type {
  AudioSave,
  GearMenuConfig,
  SystemMenuConfig,
} from '../Types/systemMenu';

export const GEAR_MENU = {
  closeAfter: 4,
  items: [
    { target: 'map', label: 'Map', icon: 'map', action: 'map' },
    {
      target: 'inventory',
      label: 'Inventory',
      icon: 'book',
      action: 'inventory',
    },
    { target: 'system', label: 'Menu', icon: 'menu', action: 'menu' },
  ],
} as const satisfies GearMenuConfig;

export const AUDIO_DEFAULTS = {
  isMuted: false,
  volumes: { master: 1, music: 0.7, ambient: 0.8, effects: 0.9 },
} as const satisfies AudioSave;

export const SYSTEM_MENU = {
  pages: [
    {
      name: 'audio',
      title: 'Audio',
      sub: 'Volume and mix.',
      help: 'Changes apply right away and are remembered.',
      icon: 'speaker',
    },
    {
      name: 'graphics',
      title: 'Graphics',
      sub: 'Picture quality.',
      help: 'Auto picks for this computer and lowers itself if play runs slow.',
      icon: 'screen',
    },
    {
      name: 'interface',
      title: 'Interface',
      sub: 'Minimap and control hints.',
      help: 'Minimap and control hints.',
      icon: 'compass',
    },
    {
      name: 'controls',
      title: 'Controls',
      sub: 'Keyboard and mouse.',
      help: 'Every key the game uses.',
      icon: 'keyboard',
    },
    {
      name: 'progress',
      title: 'Progress',
      sub: 'Your save.',
      help: 'Progress saves automatically in this browser.',
      icon: 'bookmark',
    },
  ],
  volumes: [
    {
      name: 'music',
      label: 'Music',
      help: 'The score that follows you across the isle.',
    },
    {
      name: 'ambient',
      label: 'Ambient',
      help: 'Wind, water, birds and weather.',
    },
    {
      name: 'effects',
      label: 'Sound effects',
      help: 'Footsteps, the bow, wolves and pickups.',
    },
  ],
  foliage: [
    { choice: 'auto', label: 'Auto', note: 'Follows Quality.' },
    {
      choice: 'near',
      label: 'Near',
      note: 'Grass close around you. Frees the most for slower machines.',
    },
    {
      choice: 'normal',
      label: 'Normal',
      note: 'Grass a short way ahead. A good middle ground.',
    },
    {
      choice: 'far',
      label: 'Far',
      note: 'Grass well into the distance. The full look of the meadows.',
    },
    {
      choice: 'veryFar',
      label: 'Very far',
      note: 'Grass deep into the distance. For strong graphics cards.',
    },
  ],
  minimap: [
    {
      mode: 'rotate',
      label: 'Rotating',
      note: 'The map turns with you. What’s ahead is always up.',
    },
    {
      mode: 'fixed',
      label: 'North up',
      note: 'The map stays put, north on top. Your arrow turns instead.',
    },
  ],
  hints: [
    {
      isOn: true,
      label: 'On',
      note: 'Keys for what you are doing show at the screen edge.',
    },
    {
      isOn: false,
      label: 'Off',
      note: 'A clean screen. Keys live on the Controls page.',
    },
  ],
  controls: [
    {
      title: 'Move and look',
      binds: [
        { label: 'Move', keys: 'WASD' },
        { label: 'Sprint', action: 'sprint' },
        { label: 'Jump', action: 'jump' },
        { label: 'Look around', keys: 'Drag' },
        { label: 'Zoom', keys: 'Wheel' },
      ],
    },
    {
      title: 'Actions',
      binds: [
        { label: 'Interact and pick up', action: 'interact' },
        { label: 'Ride Horo or the boat, get off', action: 'ride' },
        { label: 'Whistle for Horo', action: 'whistle' },
        { label: 'Ready the bow', action: 'archery' },
        { label: 'Aim, or lower the bow', action: 'aim' },
        { label: 'Shoot while aiming', action: 'jump' },
        { label: 'Hold to aim', keys: 'Right-click' },
        { label: 'Shoot while holding right-click', keys: 'Left-click' },
        { label: 'Cancel a shot', action: 'menu' },
        { label: 'Change arrow', action: 'switchArrow' },
        { label: 'Paraglider', action: 'glide' },
        { label: 'Torch', action: 'torch' },
        { label: 'Binoculars', action: 'scope' },
        { label: 'Heat view in binoculars', action: 'heatView' },
        { label: 'Zoom binoculars', keys: 'Scroll' },
      ],
    },
    {
      title: 'Wolves and Kiro',
      binds: [
        { label: 'Tame a downed wolf, feed Kiro', action: 'interact' },
        { label: 'Send Kiro to hunt', action: 'hunt' },
      ],
    },
    {
      title: 'Food tab',
      binds: [
        { label: 'Eat', keys: 'F' },
        { label: 'Cook', keys: 'C' },
        { label: 'Empty the pot', keys: 'X' },
        { label: 'Take the dish', keys: 'Enter' },
      ],
    },
    {
      title: 'Shrines',
      binds: [
        { label: 'Use a terminal', action: 'interact' },
        { label: 'Maze map', action: 'mazeMap' },
      ],
    },
    {
      title: 'Menus and map',
      binds: [
        { label: 'Map', action: 'map' },
        { label: 'Inventory', action: 'inventory' },
        { label: 'System menu', action: 'menu' },
        { label: 'Trail', keys: 'H' },
        { label: 'Recentre', keys: 'R' },
        { label: 'Clear markers', keys: 'C' },
      ],
    },
  ],
  text: {
    autoLabel: 'Auto',
    autoNote: 'Picked for this computer, lowered if play runs slow.',
    recommended: 'Recommended',
    foliageAuto: 'Follows Quality. Right now that is {label}, about {reach} m.',
    muteHelp: 'Turn all game sound on or off.',
    masterHelp: 'Overall loudness of everything.',
    resetIdle: 'Wipe this browser’s save and begin again from the shore.',
    rescueReady: 'Back to the last solid ground',
    rescueBlocked: 'Not during a fight',
    resetAsk:
      'Erase keys, unlocked regions and discoveries? The world starts over.',
    fpsRefresh: 0.5,
  },
} as const satisfies SystemMenuConfig;
