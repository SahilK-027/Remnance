import type { PhotoConfig } from '../Types/photo';

export const PHOTO = {
  filters: [
    {
      id: 'none',
      label: 'None',
      swatch: 'linear-gradient(135deg, #9fd0e8, #6fae5c)',
      shader: 0,
    },
    {
      id: 'toon',
      label: 'Toon',
      swatch:
        'linear-gradient(135deg, #ffd54a 33%, #4fb3ff 33% 66%, #ff6b6b 66%)',
      shader: 1,
    },
    {
      id: 'manga',
      label: 'Manga',
      swatch:
        'radial-gradient(#111 38%, transparent 42%) 0 0 / 0.4em 0.4em #fff',
      shader: 2,
    },
    {
      id: 'pencil',
      label: 'Pencil',
      swatch:
        'repeating-linear-gradient(45deg, #ece9e0 0 0.16em, #55555e 0.16em 0.26em)',
      shader: 3,
    },
    {
      id: 'watercolour',
      label: 'Watercolour',
      swatch:
        'radial-gradient(circle at 32% 32%, #f7eedb, #86c3cf 60%, #d98ea2)',
      shader: 4,
    },
    {
      id: 'oil',
      label: 'Oil paint',
      swatch: 'conic-gradient(#274c8f, #d98b2b, #5a7f2f, #8a2f3c, #274c8f)',
      shader: 5,
    },
    {
      id: 'woodblock',
      label: 'Woodblock print',
      swatch: 'linear-gradient(#2b5485, #73a1b3 40%, #f2e3c2 60%, #c75440)',
      shader: 6,
    },
    {
      id: 'paperCut',
      label: 'Paper cut-out',
      swatch:
        'linear-gradient(160deg, #f6c9a0 30%, #e58b6b 31% 55%, #5f9c86 56% 78%, #2f5a5e 79%)',
      shader: 7,
    },
    {
      id: 'stainedGlass',
      label: 'Stained glass',
      swatch:
        'conic-gradient(#d8433f 0 20%, #15151b 0 23%, #f2b632 0 45%, #15151b 0 48%, #2f7fd0 0 72%, #15151b 0 75%, #3fa65a 0 97%, #15151b 0)',
      shader: 8,
    },
    {
      id: 'blueprint',
      label: 'Blueprint',
      swatch:
        'repeating-linear-gradient(90deg, #cfe2ff 0 0.05em, transparent 0.05em 0.4em), repeating-linear-gradient(#cfe2ff 0 0.05em, #164a9e 0.05em 0.4em)',
      shader: 9,
    },
    {
      id: 'pixel',
      label: 'Pixel art',
      swatch:
        'conic-gradient(#4fb35a 25%, #3a6fd8 0 50%, #4fb35a 0 75%, #ffd54a 0)',
      shader: 10,
    },
    {
      id: 'hologram',
      label: 'Hologram',
      swatch:
        'repeating-linear-gradient(#0a3a5a 0 0.12em, #5fe3ff 0.12em 0.24em)',
      shader: 11,
    },
    {
      id: 'neon',
      label: 'Night neon',
      swatch:
        'linear-gradient(135deg, #ff2a9d 30%, #12061f 45% 55%, #19d9ff 70%)',
      shader: 12,
    },
    {
      id: 'echo',
      label: 'Echo',
      swatch:
        'repeating-linear-gradient(90deg, #dff6ff 0 0.12em, #3f7fb0 0.12em 0.32em)',
      shader: 13,
    },
    {
      id: 'halloween',
      label: 'Halloween',
      swatch: 'linear-gradient(135deg, #ff8a1c 40%, #4a0f73 60%)',
      shader: 14,
    },
    {
      id: 'golden',
      label: 'Golden hour',
      swatch: 'linear-gradient(135deg, #ffe0a0, #e0742f)',
      shader: 15,
    },
    {
      id: 'noir',
      label: 'Film noir',
      swatch: 'linear-gradient(135deg, #f2f2f2, #101014)',
      shader: 16,
    },
    {
      id: 'vintage',
      label: 'Vintage',
      swatch: 'linear-gradient(135deg, #c9603a, #d9c79a 45%)',
      shader: 17,
    },
  ],
  frames: [
    {
      id: 'none',
      label: 'None',
      swatch: '#6fae5c',
      shader: 0,
      stampSide: 0.05,
      stampBottom: 0.05,
      isStampDark: false,
    },
    {
      id: 'print',
      label: 'Photo print',
      swatch: 'linear-gradient(#5f93c0 68%, #f7f4ea 68%)',
      shader: 1,
      stampSide: 0.052,
      stampBottom: 0.036,
      isStampDark: true,
    },
    {
      id: 'cinema',
      label: 'Cinema',
      swatch: 'linear-gradient(#08080a 24%, #5f93c0 24% 76%, #08080a 76%)',
      shader: 2,
      stampSide: 0.05,
      stampBottom: 0.028,
      isStampDark: false,
    },
    {
      id: 'paper',
      label: 'Torn paper',
      swatch: 'radial-gradient(circle, #5f93c0 50%, #f7f0e0 58%)',
      shader: 3,
      stampSide: 0.09,
      stampBottom: 0.085,
      isStampDark: false,
    },
    {
      id: 'film',
      label: 'Film strip',
      swatch: 'linear-gradient(90deg, #111 22%, #5f93c0 22% 78%, #111 78%)',
      shader: 4,
      stampSide: 0.05,
      stampBottom: 0.115,
      isStampDark: false,
    },
    {
      id: 'stamp',
      label: 'Postage stamp',
      swatch: 'radial-gradient(#5f93c0 45%, #f7f4ea 48% 64%, #22262f 68%)',
      shader: 5,
      stampSide: 0.1,
      stampBottom: 0.1,
      isStampDark: false,
    },
    {
      id: 'panel',
      label: 'Comic panel',
      swatch: 'radial-gradient(circle, #5f93c0 48%, #111 50% 58%, #fff 60%)',
      shader: 6,
      stampSide: 0.075,
      stampBottom: 0.07,
      isStampDark: false,
    },
  ],
  effects: [
    { id: 'none', label: 'None', swatch: '#3a3f4c', shader: 0 },
    {
      id: 'petals',
      label: 'Petals',
      swatch: 'radial-gradient(circle, #ffd6e2, #ee86a8)',
      shader: 1,
    },
    {
      id: 'leaves',
      label: 'Leaves',
      swatch: 'linear-gradient(135deg, #f3b32c, #b8381a)',
      shader: 2,
    },
    {
      id: 'snow',
      label: 'Snow',
      swatch: 'radial-gradient(circle, #fff 30%, #8fb0d6)',
      shader: 3,
    },
    {
      id: 'fireflies',
      label: 'Fireflies',
      swatch: 'radial-gradient(circle, #f2ff9a 20%, #33491a 60%)',
      shader: 4,
    },
    {
      id: 'embers',
      label: 'Embers',
      swatch: 'radial-gradient(circle, #ffd27a 15%, #d9480f 40%, #2a1010 70%)',
      shader: 5,
    },
    {
      id: 'bats',
      label: 'Bats',
      swatch: 'linear-gradient(135deg, #160a20 50%, #ff8a1c 50%)',
      shader: 6,
    },
    {
      id: 'bubbles',
      label: 'Bubbles',
      swatch:
        'radial-gradient(circle at 35% 30%, #fff 8%, #5a86b0 20% 55%, #e6b8f0 68%)',
      shader: 7,
    },
    {
      id: 'sparkles',
      label: 'Sparkles',
      swatch: 'radial-gradient(circle, #fff 12%, #ffe08a 25%, #2b3358 60%)',
      shader: 8,
    },
    {
      id: 'speed',
      label: 'Speed lines',
      swatch: 'repeating-conic-gradient(#fff 0 12deg, #22262f 12deg 30deg)',
      shader: 9,
    },
  ],
  stamps: [
    { id: 'none', label: 'None', swatch: '#3a3f4c' },
    {
      id: 'date',
      label: 'Date',
      swatch: 'linear-gradient(135deg, #f4dca0, #8d6f3a)',
    },
    {
      id: 'place',
      label: 'Place and date',
      swatch: 'linear-gradient(135deg, #9fd8ff, #f4dca0)',
    },
    {
      id: 'details',
      label: 'Full details',
      swatch: 'linear-gradient(135deg, #9fd8ff, #c08bd8)',
    },
  ],
  tabs: [
    {
      id: 'filter',
      label: 'Filters',
      icon: 'photo-filters',
      choice: 'filter',
      dials: ['strength'],
    },
    {
      id: 'colour',
      label: 'Colour',
      icon: 'photo-colour',
      choice: null,
      dials: [
        'brightness',
        'contrast',
        'warmth',
        'saturation',
        'vignette',
        'grain',
      ],
    },
    {
      id: 'effect',
      label: 'Effects',
      icon: 'photo-effects',
      choice: 'effect',
      dials: ['amount', 'size'],
    },
    {
      id: 'frame',
      label: 'Frames',
      icon: 'photo-frames',
      choice: 'frame',
      dials: [],
    },
    {
      id: 'stamp',
      label: 'Stamp',
      icon: 'photo-stamp',
      choice: 'stamp',
      dials: [],
    },
  ],
  cameraDials: ['blur', 'zoom', 'tilt'],
  dials: [
    {
      name: 'strength',
      label: 'Strength',
      min: 0,
      max: 1,
      step: 0.01,
      unit: 'percent',
    },
    {
      name: 'amount',
      label: 'Amount',
      min: 0,
      max: 1,
      step: 0.01,
      unit: 'percent',
    },
    {
      name: 'size',
      label: 'Size',
      min: 0.3,
      max: 2,
      step: 0.05,
      unit: 'times',
    },
    {
      name: 'brightness',
      label: 'Brightness',
      min: -1,
      max: 1,
      step: 0.02,
      unit: 'signed',
    },
    {
      name: 'contrast',
      label: 'Contrast',
      min: -1,
      max: 1,
      step: 0.02,
      unit: 'signed',
    },
    {
      name: 'warmth',
      label: 'Warmth',
      min: -1,
      max: 1,
      step: 0.02,
      unit: 'signed',
    },
    {
      name: 'saturation',
      label: 'Colour',
      min: -1,
      max: 1,
      step: 0.02,
      unit: 'signed',
    },
    {
      name: 'vignette',
      label: 'Dark edges',
      min: 0,
      max: 1,
      step: 0.01,
      unit: 'percent',
    },
    {
      name: 'grain',
      label: 'Grain',
      min: 0,
      max: 1,
      step: 0.01,
      unit: 'percent',
    },
    {
      name: 'blur',
      label: 'Background blur',
      min: 0,
      max: 1,
      step: 0.01,
      unit: 'percent',
    },
    { name: 'zoom', label: 'Zoom', min: 1, max: 5, step: 0.05, unit: 'times' },
    {
      name: 'tilt',
      label: 'Tilt',
      min: -45,
      max: 45,
      step: 1,
      unit: 'degrees',
    },
  ],
  look: {
    filter: 'none',
    frame: 'none',
    effect: 'none',
    stamp: 'place',
    words: '',
    seed: 1,
    strength: 1,
    amount: 0.25,
    size: 0.8,
    brightness: 0,
    contrast: 0,
    warmth: 0,
    saturation: 0,
    vignette: 0,
    grain: 0,
    blur: 0.25,
    zoom: 1,
    tilt: 0,
  },
  camera: {
    minDistance: 1,
    maxDistance: 14,
    minPolar: 0.15,
    maxPolar: 2.3,
    maxPan: 30,
    subjectReach: { near: 2, far: 4 }, // from Inyo, over which focus moves to the middle of the picture
    panSpeed: 0.9, // at a distance of 1
    damping: 0.25,
    groundClearance: 0.25,
    rideHeight: 2, // Inyo's feet this far up or less are still over the ground
    echoGap: 0.75, // between two copies in the Echo filter
  },
  focus: {
    keep: 0.5, // stays sharp around the focus
    radius: 0.024, // of the picture height, at full blur
  },
  capture: {
    longEdge: 2560, // px
    quality: 0.93,
    thumbEdge: 480, // px
    thumbQuality: 0.82,
  },
  detail: {
    // lines: picture lines the filters draw with
    full: { lines: 900, blurSamples: 72, glowSamples: 56 },
    moving: { lines: 900, blurSamples: 28, glowSamples: 20 },
    preview: { lines: 340, blurSamples: 0, glowSamples: 20 },
  },
  previews: {
    columns: 5,
    width: 256, // px of the drawing
    amount: 0.6, // more and larger than in a photo, to read when small
    size: 1.8,
  },
  frameTime: 0.012, // fast screens skip frames closer together than this
  blurSettleTime: 0.1,
  settleTime: 0.8, // keeps drawing this long after the last change, so grass and mist catch up
  albumLimit: 60,
  printTime: 2.6,
  wordLimit: 40,
  cinemaAspect: 2.39, // matches frames.glsl
  text: {
    saved: 'Saved to your album',
    full: 'Album full. Delete a photo to make space.',
    failed: 'This photo could not be saved.',
  },
} as const satisfies PhotoConfig;
