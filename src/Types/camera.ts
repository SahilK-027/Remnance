export interface CameraConfig {
  readonly fov: number;
  readonly near: number;
  readonly far: number;
  readonly startDistance: number;
  readonly startHeight: number;
  readonly lookAtHeight: number;
  readonly minDistance: number;
  readonly maxDistance: number;
  readonly minPolar: number;
  readonly maxPolar: number;
  readonly lookUp: {
    readonly from: number;
    readonly full: number;
    readonly floorReach: number;
    readonly floorRise: number;
    readonly floorFall: number;
  };
  readonly rotateSpeed: number;
  readonly zoomSpeed: number;
  readonly orbitDamping: number;
  readonly aimOrbitDamping: number;
  readonly followSmoothness: number;
  readonly groundClearance: number;
  readonly waterClearance: number;
  readonly blockMargin: number;
  readonly shotReturn: number;
  readonly room: {
    readonly distance: number;
    readonly halfWidth: number;
    readonly margin: number;
    readonly near: number;
    readonly enough: number;
    readonly lifts: readonly number[];
    readonly turns: readonly number[];
    readonly slack: number;
    readonly easeIn: number;
    readonly easeOut: number;
    readonly liftEase: number;
  };
  readonly playerFade: {
    readonly gone: number;
    readonly solid: number;
    readonly ease: number;
  };
}
