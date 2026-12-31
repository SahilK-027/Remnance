import type { MazeConfig } from '../Types/maze';

export const MAZE = {
  marker: 'maze',
  heartMarker: 'maze_heart',
  heartReach: 3,
  terminal: {
    prompt: 'Lower the walls',
    ring: { radius: 1.3, lift: 0.04, color: 0x9fe08a },
    colors: { ready: 0x9fe08a, solved: 0xffd76e },
  },
  start: {
    // the terminal in front of the bridge
    x: 4.6, // hall-local, clear of the carpet and the lantern
    z: 34.8,
    faces: 'entry', // hall marker its screen looks at
    reach: 3.6,
    prompt: { first: 'Show the map', again: 'New maze and map' },
    ring: { radius: 1.5, lift: 0.04, color: 0x9fe08a },
  },
  look: 4, // time of the one look at the map inside the maze
  gate: {
    reach: 1.1, // how close to a closed gate the hint shows
    margin: 0.4, // how far in counts as inside the maze
    leave: 1, // how far out ends this maze
    mapGap: 0.62, // cells between the gate and the map arrow that waits outside it
    thickness: 0.24,
  },
  cells: 9, // per side, as the hall's maze empty says
  cell: 6.5,
  wallThickness: 1, // wall body depth, as the hall's maze empty says; walls stop half of it short of each node
  wallHeight: 7,
  wallFoot: 1.36,
  outerLoops: 3, // extra openings in the outer band, so it is not a pure tree
  deadEndPools: 3,
  lamps: 7,
  route: [16, 30],
  choices: 3,
  rolls: 400,
  deadEnd: 3,
  lightmapScale: 1.0643, // irradiance the brightest piece lightmap texel stands for, printed by the bake
  motion: {
    reach: 39, // from the maze centre to its farthest wall
    depth: 8, // how far a wall goes down, the pier heads end under the floor
    signal: 0.95, // light running from the terminal to the gate
    sink: { spread: 0.7, time: 0.95 }, // outer walls first, then toward the middle; spread is the time between the first and the last wall, time what one wall takes
    swapAfter: 0.1,
    trace: { spread: 0.75, lead: 0.45 }, // the new layout is drawn on the floor before its walls come
    rise: { spread: 1, time: 1.35 }, // middle first, then out to the gates
    rest: 0.25,
    map: 8, // time the map shows before the gates open
    openAfter: 0.2,
    open: 1.5,
    walkAt: 0.6, // share of the opening after which the gates let her through
    close: 0.9,
    solvedPace: 0.55, // speed of the last sinking next to a normal one
  },
  tops: { wall: 0.07, pier: 0.17 }, // what stays above the floor once solved
  light: { color: 0x3fe05a, hot: 0xd8ffc4, dust: 0x676c32 }, // dust is the floor and pillar tops as the baked light shows them
  floorLift: 0.025,
  signal: {
    width: 1.7,
    lift: 0.045,
    from: 1.45, // where the light starts, off the terminal's middle
    bend: 1.3, // radius of the turn onto the carpet
    foot: { depth: 1.6, lift: 0.05 }, // the strip along the gate
  },
  barrier: { height: 6.9, lift: 0.02 },
  dust: { puffs: 300, sparks: 900 },
  heartColumn: { height: 18, radius: 0.8, color: 0x9fe08a },
  lamp: {
    clear: 0.95,
    radius: 0.5,
    height: 2.9,
    flame: 2.2,
    color: [2.4, 1.6, 0.7], // linear, above 1 so it glows past white
    halo: 2.7,
    haloOpacity: 0.5,
    pool: 5.4,
    poolOpacity: 0.3,
  },
  pool: { size: 3, splat: 5.4, lift: 0.02 },
} as const satisfies MazeConfig;
