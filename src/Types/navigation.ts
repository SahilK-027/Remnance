export type HeightSampler = (x: number, z: number) => number;

export interface NavObstacles {
  readonly bucketSize: number; // m, at least the largest bound, so a point query reads 3 by 3 buckets
  readonly bucketsPerSide: number;
  readonly bucketStart: Int32Array; // CSR offsets, buckets squared plus one
  readonly items: Int32Array; // obstacle indices by bucket
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly scale: Float32Array;
  readonly cos: Float32Array; // of the instance yaw
  readonly sin: Float32Array;
  readonly bound: Float32Array; // m, footprint max plus agent radius
  readonly profileOffset: Int32Array; // into profiles
  readonly profiles: Float32Array; // 16 footprint radii per shape, unit scale
}

export interface NavPath {
  points: Float32Array; // x, z pairs, start excluded
  count: number;
  reached: boolean; // false when the path ends at the closest reachable cell
}

export interface NavPoint {
  x: number;
  z: number;
}

export interface NavAvoid {
  readonly x: number;
  readonly z: number;
  readonly radius: number; // m
}

export interface SteerAgent {
  x: number;
  z: number;
  yaw: number;
  side: number; // 1 or -1, which way it slips round an obstacle
  lastDirection: number; // heading index picked last call, -1 for none
  clear: number; // 0 to 1, how open the chosen way is
  sideCooldown: number; // steer calls before the side may flip again
}
