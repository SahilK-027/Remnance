import type { HeronsConfig } from '../Types/herons';

export const HERON_STATE = {
  idle: 0, // stands, preens, looks about
  walk: 1, // steps to a spot near its flock
  drink: 2, // dips its bill at the water's edge
  alert: 3, // neck up, watching Inyo
  takeoff: 4, // land_to_fly, leaves the ground part way in
  fly: 5, // flapping toward the flock's next site
  land: 6, // fly_to_land, on the ground at the touchdown time
  dying: 7, // shot: Death clip, falling to the ground or the water
  dead: 8, // lying there, Inyo can collect it
  gone: 9, // hidden until it respawns with its flock
} as const;

export const HERONS = {
  length: 1.4, // m bill to tail, larger than life like the other animals
  seed: 0x4e7a11,
  sites: {
    step: 4, // m between ground samples
    innerRadius: 385, // m from the island centre; past it is beach and sea
    shoreMin: 0.05, // m above the water a shore cell starts
    shoreMax: 0.9, // m above the water a shore cell ends
    waterDepth: 0.3, // m of water a cell needs to count as water
    maxSlope: 0.25, // rise per metre
    minShoreCells: 14, // shore cells within the room radius a site needs
    roomRadius: 12, // m, open shore round a site with no cliff or steep bank in it
    steepSlope: 0.6, // rise per metre that counts as a cliff
    borderMargin: 18, // m from a region wall
    koiReach: 40, // m from a koi school a koi site may sit
    spacing: 60, // m between sites
    count: 24, // sites in all, flocks fly between them
  },
  flocks: { koi: 5, other: 5 },
  flockSize: { min: 3, range: 3 }, // 3 to 5
  spread: 7, // m from the flock centre a bird lands
  roam: 14, // m from the flock centre a bird walks or hops to
  borderMargin: 8, // m from a region wall a bird walks to
  personalSpace: 1.2, // m kept from flockmates
  streaming: { activeRadius: 130, activeMargin: 20, animationRadius: 50 },
  ground: {
    wadeDepth: 0.25, // m of water a heron stands in
    bankHeight: 1.2, // m above the water it walks up to
    drinkHeight: 0.12, // m above the water at most to drink
  },
  idleTime: { min: 5, range: 10 }, // s
  walkChance: 0.45,
  drinkChance: 0.3,
  soloChance: 0.12, // flies a short hop on its own
  callChance: 0.08, // croaks when it picks its next activity
  callGap: { min: 14, range: 16 }, // s a flock stays quiet after one of them croaks
  solo: { reach: { min: 10, range: 14 }, height: 4, speed: 6 }, // m, m above the ground, m/s
  reaction: { min: 0.15, range: 0.9 }, // s before a bird notices Inyo
  wariness: { min: 0.7, range: 0.5 }, // × alert radius per bird, so the flock notices her one by one
  calmRate: 0.5, // 1/s chance an alert bird relaxes once she is gone
  rateSpread: 0.12, // ± clip speed per bird
  walkSpeed: 0.53, // m/s, matches the Walk clip at this size
  walkReach: 4, // m a walk goes at most
  turnRate: 1.6, // rad/s on the ground
  alertRadius: { still: 11, walk: 20, sprint: 38 },
  fleeRadius: { still: 5.5, walk: 12, sprint: 24 },
  calmTime: 4, // s past the alert radius before the flock settles
  takeoffDelay: { min: 0.25, range: 0.45 }, // s between one bird leaving and the next
  takeoffHeed: 0.5, // s before it leaves a waiting bird raises its neck
  haste: { min: 1.3, range: 0.6 }, // × takeoff speed when scared, most when Inyo is right beside it
  stay: { min: 70, range: 110 }, // s at a site before the flock moves on
  hopRange: { min: 50, max: 260 }, // m to the next site
  takeoff: {
    liftAt: 0.37, // s into land_to_fly the feet leave the ground
    climb: 4, // m gained by the end of the clip
    speed: 5, // m/s at the end of the clip
  },
  flight: {
    speed: 9, // m/s cruise
    speedSpread: 1.3, // ± m/s per bird and flight
    height: 12, // m above the ground
    heightSpread: 3.5, // ± m per bird and flight
    veer: 0.7, // ± rad off its course a bird leaves the ground
    turnRate: 1.1, // rad/s
    bank: 0.35, // rad of roll per rad/s of turn
    glideDistance: 45, // m out where the descent starts
    approachSpeed: 4, // m/s when the landing clip starts
    approachHeight: 2.5, // m above the ground when it starts
  },
  landing: { touchdown: 1.23 }, // s into fly_to_land the feet are down
  fade: 0.3, // s clip crossfade
  hitRadius: 0.3, // m around the body centre
  arrowSeatDepth: 0.02, // m past the body centre
  gravity: 9.8, // m/s² a shot bird falls at
  floatDepth: 0.05, // m under the water a bird shot over deep water floats
  corpseTime: 120, // s the body stays collectable
  respawnTime: 90, // s hidden before it comes back
  respawnMinDistance: 60, // m Inyo keeps from the flock for a respawn
  collectRadius: 2.5, // m, flat
  tint: {
    morphs: [
      { color: '#8a929c', flatten: 0, weight: 4 }, // grey heron
      { color: '#4c5468', flatten: 0, weight: 2.5 }, // slate, tricolour adult
      { color: '#8a5a40', flatten: 0.2, weight: 1.5 }, // rufous, tricolour young
      { color: '#ecebe4', flatten: 0.75, weight: 1.5 }, // white, great egret
    ],
    value: 0.12, // ± per bird brightness on top of its morph
    plumageLuma: 0.25, // average linear brightness of the texture's feathers
    plumageSaturation: [0.18, 0.35], // feathers fully recoloured below, beak and legs kept above
  },
} as const satisfies HeronsConfig;
