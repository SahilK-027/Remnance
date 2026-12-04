export const NAVIGATION = {
  version: 1,
  cell: 1, // m
  flatCost: 10, // cost of a flat cell; steeper cells cost more, up to 250
  agentRadius: 0.32, // m, body half-width kept off trunks and rocks
  beachBit: 0x80, // region byte flag for the outer sand ring
  shoreBit: 0x40, // region byte flag for ground under 0.4 m above the water, Kiro's only
  regionBits: 0x3f, // the region id itself
  companionAllowed: 0x3f, // region mask that lets Kiro onto the sand and the shore
  allRegions: 0xff, // region mask that keeps an agent inland
  directions: 16, // steering headings and obstacle footprint sectors
  path: {
    maxWindow: 200, // cells per side of the A* search window
    nodeBudget: 9000,
    windowMargin: 24, // cells round start and goal for detours
    heuristicWeight: 1.35, // weighted octile: fewer expansions, string pulling straightens the result
    reachSnap: 3.2, // m, a goal snapped this far off a blocked cell still counts as reached
    goalSnap: 5, // m, search radius for a walkable goal cell
    nearestRadius: 6, // m, default search radius of nearestWalkable
    minPoints: 16, // smallest path buffer, in points
  },
  steer: {
    probes: 3,
    probeSpacing: 0.8, // probe distance per step, times the look distance
    lookPerSpeed: 0.45, // s, look distance = speed times this, at least minLook
    minLook: 1, // m
    probeWeights: [1, 0.75, 0.45], // nearest probe weighs most
    nearStep: 0.5, // m between samples out to the first probe, so no thin blocked strip is stepped over
    steepFactor: 3, // a cell costlier than flatCost times this counts as steep
    steepDanger: 0.35, // danger share of a steep probe
    avoidReach: 2.4, // avoid circles count within their radius plus look times this
    avoidAhead: 0.3, // an avoid circle counts once this far ahead (cosine)
    facingWeight: 0.12,
    sideWeight: 0.04,
    dangerPenalty: 0.25,
    keepBonus: 0.07, // last frame's heading keeps this edge, so near ties don't twitch
    exactDot: 0.9, // open ground this close to the goal heading takes the exact heading
    boxedDanger: 0.75, // danger at which it slips round the other side
    sideCooldown: 60, // steer calls before the side may flip again
  },
  swimmer: { steepFrom: 1.05, steepest: 2, steepCost: 250 }, // rise per run: banks a swimming companion still climbs, at the highest cost
  gradeStep: 1.2, // m each side of the point for grade sampling
} as const;
