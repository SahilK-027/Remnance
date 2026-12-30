import type { ArrivalConfig } from '../Types/arrival';
import { BOAT } from './boat';

export const ARRIVAL = {
  camera: { x: -67.5, z: 442.8 }, // the last shot is filmed from round here, a metre nearer the sand than the boat stops
  stand: { x: -64, z: 434 }, // where a new game starts, on the sand beside the boat
  route: [[-50, 498], [-56, 480], [-63, 461], BOAT.position], // the world ends at z 512, so the camera has to stay north of it
  duration: 21.9, // she reaches the sand as the story says "Not yet."
  slowing: 5, // the boat loses speed this long before the end
  rest: 2, // she moves the lever to stop this long before the end
  catchUp: 0.5, // how strongly the ride follows the voice when they drift apart
  fade: { out: 0.7, hold: 0.35, in: 1 },
  map: {
    lookDown: [1.4, 2.4],
    lookUp: [5.3, 6.1],
    lower: [6.5, 7.8],
    gone: 12,
  }, // gone while the camera is high above her
  faces: [
    { until: 1.9, face: 'calm' },
    { until: 5.7, face: 'halfShut' }, // her eyes are on the map
    { until: 6.9, face: 'surprised' }, // the island
  ],
  sway: { move: 0.008, turn: 0.0025, rate: 0.9 }, // the camera is held by hand
  takes: [
    {
      until: 3,
      keys: [
        {
          at: 0,
          anchor: 'deck',
          pose: [-3, 1.4, 2.3],
          look: [0, 1.05, 0],
        },
        {
          at: 3,
          anchor: 'deck',
          pose: [-1.15, 1.15, 1],
          look: [0, 1, -0.25],
        },
      ],
    }, // "So, Inyo...", her face from the front, until she looks down at the map
    {
      until: 5.2,
      keys: [
        {
          at: 3,
          anchor: 'deck',
          pose: [0.501, 0.949, -0.571],
          look: [0.127, 0.647, -0.173],
        },
        {
          at: 5.2,
          anchor: 'deck',
          pose: [0.41, 0.93, -0.36],
          look: [0.12, 0.65, -0.1],
        },
      ],
    }, // "Only you can", over her shoulder and closer to the drawn islands
    {
      until: 6.9,
      keys: [
        {
          at: 5.2,
          anchor: 'deck',
          pose: [0.37, 0.95, 0.72],
          look: [0.02, 1, -0.2],
        },
        {
          at: 6.9,
          anchor: 'deck',
          pose: [0.28, 0.97, 0.52],
          look: [0.02, 1.03, -0.2],
        },
      ],
    }, // "make these woods remember", she looks up and sees the island
    {
      until: 15.87,
      keys: [
        {
          at: 6.9,
          anchor: 'boat',
          pose: [1.8, 2.4, 7],
          look: [-0.5, 2, -12],
        },
        {
          at: 15.87,
          anchor: 'boat',
          pose: [8, 34, 18],
          look: [25, 14, -110],
        },
      ],
    }, // "Awaken the shrines", from behind the boat, rises until the Blue Shrine shows
    {
      until: 30,
      keys: [
        {
          at: 15.87,
          anchor: 'beach',
          pose: [3, 1.6, -5.6],
          look: [0, 0.9, 0],
        },
        { at: 30, anchor: 'beach', pose: [2.2, 1.4, -4], look: [0, 1, 0] },
      ],
    }, // "The mist has taken much", from the sand as she comes in
  ],
} as const satisfies ArrivalConfig;
