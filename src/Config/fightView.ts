export const FIGHT_VIEW = {
  linger: 2.5, // after the last enemy gives up, so a short pause in a fight calls no pet back
  behind: 3.5, // from the camera to where a pet waits
  side: 3,
  arrived: 1.5,
  patience: 2, // in view this long before a pet moves off, or every turn of the camera would send it running
  newSpot: 3, // before a pet on its way may change where it goes
  snap: 4, // round the spot a ground pet waits at
  far: 15, // from Inyo, farther and a pet closes up again
  seen: { side: 1.25, room: 1.5, back: 1.2 }, // share of depth to each side, a little wider than the screen, with room for the pet's body
  perch: { behind: 4, side: 1, up: 0.6 }, // where a bird waits, from the camera
  bird: { speed: 4, near: 10 }, // it flies there calmly, quicker only while farther than this from it
} as const;
