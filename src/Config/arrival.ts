import type { ArrivalConfig } from '../Types/arrival';
import { BOAT } from './boat';

export const ARRIVAL = {
  stand: { x: -64, z: 434 }, // where a new game starts, on the sand beside the boat
  route: [[-50, 498], [-56, 480], [-63, 461], BOAT.position], // the world ends at z 512, so the camera has to stay north of it
  duration: 21.9, // she reaches the sand as the story says "Not yet."
  slowing: 5, // the boat loses speed this long before the end
  rest: 2, // she stops paddling this long before the end
  catchUp: 0.5, // how strongly the ride follows the voice when they drift apart
  fade: { out: 0.7, hold: 0.35, in: 1 },
  shots: [
    {
      until: 6.64,
      anchor: 'boat',
      pose: [
        [4.2, 1.5, -1.8],
        [1.8, 2.2, 7],
      ],
      look: [
        [0, 1.05, 0],
        [-0.5, 2, -12],
      ],
    }, // "So, Inyo...", from her face round to the island ahead
    {
      until: 15.87,
      anchor: 'boat',
      pose: [
        [1.8, 2.2, 7],
        [8, 34, 18],
      ],
      look: [
        [-0.5, 2, -12],
        [25, 14, -110],
      ],
    }, // "Awaken the shrines", the same take rises until the Blue Shrine shows
    {
      until: 30,
      anchor: 'beach',
      pose: [
        [3, 1.6, -5.6],
        [2.2, 1.4, -4],
      ],
      look: [
        [0, 0.9, 0],
        [0, 1, 0],
      ],
    }, // "The mist has taken much", from the sand as she comes in
  ],
} as const satisfies ArrivalConfig;
