export const PET_DEFENCE = {
  hurtsEvery: 2, // of the bites a pet takes while it holds an enemy, or it would be worn out too soon
  farthest: 14, // from the pet, farther and the enemy goes back to Inyo
  remember: 3, // an enemy stays hers this long once the red arrow is off it
  settle: 0.5, // the arrow must rest this long on an enemy a pet holds, not just pass over it
} as const;
