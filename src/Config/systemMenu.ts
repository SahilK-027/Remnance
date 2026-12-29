import type {
  AudioSave,
  LookSave,
  SystemMenuConfig,
} from '../Types/systemMenu';

export const AUDIO_DEFAULTS = {
  isMuted: false,
  volumes: { master: 1, music: 0.7, ambient: 0.8, effects: 0.9 },
} as const satisfies AudioSave;

export const LOOK_DEFAULTS = {
  sensitivity: 1,
  isInverted: false,
} as const satisfies LookSave;

export const SYSTEM_MENU = {
  pages: [
    {
      name: 'audio',
      title: 'Audio',
      icon: 'speaker',
    },
    {
      name: 'graphics',
      title: 'Graphics',
      icon: 'screen',
    },
    {
      name: 'interface',
      title: 'Interface',
      icon: 'compass',
    },
    {
      name: 'controls',
      title: 'Controls',
      icon: 'keyboard',
    },
    {
      name: 'progress',
      title: 'Progress',
      icon: 'bookmark',
    },
  ],
  volumes: [
    {
      name: 'music',
      label: 'Music',
      help: 'Background music.',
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
    { choice: 'auto', label: 'Auto' },
    { choice: 'near', label: 'Near' },
    { choice: 'normal', label: 'Normal' },
    { choice: 'far', label: 'Far' },
    { choice: 'veryFar', label: 'Very far' },
  ],
  minimap: [
    {
      mode: 'rotate',
      label: 'Rotating',
      note: 'The map turns as you turn.',
    },
    {
      mode: 'fixed',
      label: 'North up',
      note: 'The map stays still. Your arrow turns.',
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
        { label: 'Zoom', keys: 'Scroll' },
      ],
    },
    {
      title: 'Actions',
      binds: [
        { label: 'Interact and pick up', action: 'interact' },
        { label: 'Get on or off Horo, Kuma or the boat', action: 'ride' },
        { label: 'Call Horo', action: 'whistle' },
        { label: 'Tool wheel', action: 'toolWheel' },
        { label: 'Paraglider', action: 'glide' },
        { label: 'Torch', action: 'torch' },
        { label: 'Eat', action: 'quickEat' },
        { label: 'Switch food', action: 'switchFood' },
      ],
    },
    {
      title: 'Horo, Kuma, boat and paraglider',
      binds: [
        { label: 'Attack while riding Kuma', action: 'jump' },
        { label: 'Steer the paraglider', keys: 'AD' },
        { label: 'Drive the boat', keys: 'WASD' },
      ],
    },
    {
      title: 'Weapons',
      binds: [
        { label: 'Take out the equipped weapon', action: 'weapon' },
        { label: 'Switch weapon', action: 'switchWeapon' },
        { label: 'Put the weapon away', action: 'menu' },
      ],
    },
    {
      title: 'Bow, once it is out',
      binds: [
        { label: 'Aim, or stop aiming', action: 'weapon' },
        { label: 'Hold to aim', keys: 'Right-click' },
        { label: 'Shoot while aiming', keys: 'Left-click' },
        { label: 'Shoot after aiming with Y', action: 'jump' },
        { label: 'Cancel a shot', action: 'menu' },
        { label: 'Switch arrows', action: 'switchArrow' },
      ],
    },
    {
      title: 'Stick, bone and sword',
      binds: [
        { label: 'Look around', keys: 'Mouse' },
        { label: 'Attack, or press Y', keys: 'Left-click' },
        { label: 'Let go to spin the sword', keys: 'Hold' },
      ],
    },
    {
      title: 'Binoculars',
      binds: [
        { label: 'Look or put away', action: 'scope' },
        { label: 'Heat view', action: 'heatView' },
        { label: 'Zoom', keys: 'Scroll' },
      ],
    },
    {
      title: 'Camera',
      binds: [
        { label: 'Open or close', action: 'photo' },
        { label: 'Take a photo', keys: 'Space' },
        { label: 'Move the camera', keys: 'WASD' },
        { label: 'Slide the picture', keys: 'Right drag' },
        { label: 'Change tab', keys: 'Q or E' },
        { label: 'Open the album', keys: 'G' },
      ],
    },
    {
      title: 'Companions',
      binds: [
        { label: 'Tame a hurt wolf, heal Kiro', action: 'interact' },
        { label: 'Send Kiro or Shio to hunt', action: 'hunt' },
      ],
    },
    {
      title: 'Food page',
      binds: [
        { label: 'Eat', keys: 'F' },
        { label: 'Cook', keys: 'C' },
        { label: 'Empty the pot', keys: 'X' },
        { label: 'Save the dish for later', keys: 'Enter' },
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
        { label: 'Menu', action: 'menu' },
        { label: 'Show or hide your path', keys: 'H' },
        { label: 'Centre the map on you', keys: 'R' },
        { label: 'Remove all markers', keys: 'C' },
      ],
    },
  ],
  look: { min: 0.25, max: 2, step: 0.05 },
  text: {
    lookLabel: 'Mouse sensitivity',
    lookHelp: 'How fast the view turns when you move the mouse.',
    autoLabel: 'Auto',
    autoNow: 'Auto ({label})',
    autoNote: 'Auto picks the best setting for your computer.',
    masterHelp: 'Volume of all sound.',
    resetIdle: 'Delete your save and start the game again.',
    rescueReady: 'Move to the last safe place',
    rescueBlocked: 'Not during a fight',
    resetAsk: 'Delete all progress? This cannot be undone.',
    fpsRefresh: 0.5,
  },
} as const satisfies SystemMenuConfig;
