import type { KoiConfig } from '../Types/koi';

export const KOI_STATE = {
  alive: 0,
  dying: 1, // rising to the surface and rolling belly-up
  floating: 2, // belly-up at the surface, Inyo can collect it
  sinking: 3, // left too long, sinks and shrinks away
  gone: 4, // collected or sunk, hidden until it respawns
  carried: 5, // in Shio's mouth, posed by him
} as const;

export const KOI = {
  activeRadius: 80, // m from Inyo to a school's centre inside which it swims and shows
  swimSpeed: 1.25, // m/s, each fish scales it by its baked pace
  swimDepth: -1.5, // m below the water level
  bobHeight: 0.1, // m
  bobRate: 1.5, // rad/s
  bedClearance: 0.12, // m kept above the lakebed
  surfaceClearance: 0.05, // m kept below the surface
  lookAhead: 8, // m ahead the bed is probed
  probeEvery: 6, // frames between a fish's slope probes
  maxSlope: 0.2, // rise per metre a fish turns away from
  turnSpeed: 2.4, // rad/s
  minSwimDepth: 0.5, // m of water below the swim depth a fish needs
  escapeTime: 1.2, // s a stranded fish holds its way out of the shallows
  wanderRadius: 40, // m from home before a fish turns back
  wanderReturnBias: 0.65, // 0..1, pull home at the wander edge
  fleeRadius: 8, // m from Inyo
  fearSpeed: 8, // swim speed multiplier at full fear
  fearRate: 6, // 1/s, how fast fear follows its target
  predator: { radius: 4.5, fearSpeed: 3 }, // Shio swimming: m, swim speed multiplier at full fear, slow enough for him to run one down
  restLift: 0.06, // m above the ground a koi dropped on land lies, times scale
  carriedLinger: 30, // s added to a carried koi's respawn wait
  swish: { frequency: 5, amplitude: 1, speed: 5 }, // tail wave along the body
  hitRadius: 0.22, // m, times each fish's scale
  riseTime: 1.5, // s to float up and roll belly-up
  floatTime: 120, // s belly-up at the surface, also the wait after collecting
  sinkTime: 2.5, // s to sink and shrink once left floating
  floatOffset: 0.02, // m above the water level the belly sits
  floatBob: { height: 0.03, rate: 1.2 }, // m, rad/s
  thrashTime: 2.5, // s of death flop
  thrash: { roll: 0.9, rate: 28, swish: 3 }, // rad, rad/s, tail swish multiplier while flopping
  collectRadius: 3, // m, flat
  dissolveHeight: 0.35, // m above and below the body the dissolve sweeps, times scale
  tints: ['#ffffff', '#ff999a', '#ffaa77', '#ffdd44', '#ddaa33'], // multiply the palette texture, one per baked variant
} as const satisfies KoiConfig;
