export interface DayBlend {
  day: number;
  golden: number;
  night: number;
}

export interface BloomSettings {
  threshold: number; // scene luminance where glow starts
  smoothing: number; // luminance over the threshold until glow is full
  intensity: number;
  radius: number; // 0..1 share of the blurred level mixed over the sharper one
}

export interface SprintBlurSettings {
  fovBoost: number; // deg added at full sprint
  smoothing: number; // share of the gap closed per 60 Hz frame
  blurRadius: number; // uv length of the edge blur at full sprint
  softness: number; // uv spread of the light edge smear
  innerRest: number; // clear centre radius at rest, uv by height
  innerSprint: number;
  outerRest: number; // radius where the blur is full at rest
  outerSprint: number;
}

export interface GradeSettings {
  split: number; // 0..1 how strongly shadows and highlights are tinted
  shadowTintStrength: number; // 0..1 sky colour tint on shadows
  highlightTintStrength: number; // 0..1 sun glow tint on highlights
  vignette: number; // 0..1 corner darkening
  exposure: DayBlend;
  saturation: DayBlend;
  contrast: DayBlend;
}

export interface GodRaysSettings {
  blur: boolean; // soften the light mask before the march
  resolutionScale: number; // mask blur and march size against the screen
  sunFog: boolean; // the sun mesh takes fog, so thick haze swallows its edge
  density: number; // share of the way to the sun the march covers
  decay: number; // per sample falloff
  weight: number;
  exposure: number;
  clampMax: number;
}

export interface PostFxStages {
  enabled: boolean; // off draws the scene straight to the screen
  bloom: boolean;
  godRays: boolean;
  sprint: boolean;
  toneMapping: boolean;
  grade: boolean;
}

export interface PostFxSettings {
  stages: PostFxStages;
  exposure: number; // tone mapping exposure before the day blend
  bloom: BloomSettings;
  godRays: GodRaysSettings;
  sprint: SprintBlurSettings;
  grade: GradeSettings;
}
