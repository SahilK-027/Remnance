export interface DayBlend {
  day: number;
  golden: number;
  night: number;
}

export interface BloomParams {
  threshold: number;
  smoothing: number;
  intensity: number;
  radius: number;
}

export interface SprintBlurParams {
  fovBoost: number; // deg added at full sprint
  smoothing: number;
  blurRadius: number; // uv length of the edge blur at full sprint
  softness: number;
  innerRest: number; // clear centre radius at rest, uv by height
  innerSprint: number;
  outerRest: number;
  outerSprint: number;
}

export interface GradeParams {
  split: number;
  shadowTintStrength: number;
  highlightTintStrength: number;
  vignette: number;
  exposure: DayBlend;
  saturation: DayBlend;
  contrast: DayBlend;
}

export interface GodRaysParams {
  blur: boolean;
  resolutionScale: number;
  sunFog: boolean; // the sun mesh takes fog, so thick haze swallows its edge
  density: number; // share of the way to the sun the march covers
  decay: number;
  weight: number;
  exposure: number;
  clampMax: number;
}

export interface HeatLook {
  readonly midtone: number;
  readonly glow: number;
  readonly patches: number;
  readonly warmUp: number;
  readonly sunVisible: number;
}

export interface HeatParams {
  midtone: DayBlend;
  glow: number;
  patches: number;
  warmUp: number;
}

export interface PostFxStages {
  enabled: boolean;
  bloom: boolean;
  godRays: boolean;
  sprint: boolean;
  toneMapping: boolean;
  grade: boolean;
}

export interface PostFxParams {
  stages: PostFxStages;
  exposure: number;
  bloom: BloomParams;
  godRays: GodRaysParams;
  sprint: SprintBlurParams;
  grade: GradeParams;
  heat: HeatParams;
}

export type ProbeAnswer = (inView: readonly boolean[]) => void; // one per point, empty when the read failed
