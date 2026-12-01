import type * as THREE from 'three';

export interface SunColorsConfig {
  readonly sun: number;
  readonly glow: number;
}

export interface SunConfig {
  readonly radius: number;
  readonly glowIntensity: number;
  readonly arcOvershoot: number; // rad the arc runs past each horizon
  readonly hiddenDip: number; // rad below the horizon while down
  readonly colors: {
    readonly sunrise: SunColorsConfig;
    readonly morning: SunColorsConfig;
    readonly noon: SunColorsConfig;
    readonly afternoon: SunColorsConfig;
    readonly sunset: SunColorsConfig;
  };
}

export interface MoonPhaseConfig {
  readonly name: string;
  readonly phase: number; // 0 full, 0.5 new
  readonly color: number;
  readonly glowColor: number;
  readonly glowSize: number;
  readonly glowIntensity: number;
}

export interface FadeConfig {
  readonly inAfterDusk: number; // h after dusk end the fade in starts
  readonly inDuration: number; // h
  readonly outBeforeDawn: number; // h before dawn start the fade out starts
  readonly outDuration: number; // h
}

export interface MoonConfig {
  readonly radius: number;
  readonly elevation: number; // y of the unnormalised direction (0, y, 0.866)
  readonly rotationShare: number; // of the sky rotation
  readonly fade: FadeConfig;
  readonly phases: readonly MoonPhaseConfig[];
}

export interface StarsConfig {
  readonly density: number;
  readonly brightness: number;
  readonly twinkleSpeed: number;
  readonly twinkleAmount: number;
  readonly color: number;
  readonly fade: FadeConfig;
}

export interface CloudsConfig {
  readonly radius: number; // m, dome mesh
  readonly depthShare: number; // of the camera far plane the dome is drawn at
  readonly coverage: number; // 0 clear, 1 overcast
  readonly scale: number;
  readonly speed: number;
  readonly floor: number; // view dir y below which the sky stays clear
  readonly driftRate: number; // noise units per second at speed 1
  readonly noiseTile: number; // noise units the baked texture repeats over
  readonly noiseSize: number; // texels per side
}

export interface SkyConfig {
  readonly radius: number; // m
  readonly segments: number;
  readonly rotationSpeed: number; // rad/s
  readonly sun: SunConfig;
  readonly moon: MoonConfig;
  readonly stars: StarsConfig;
  readonly clouds: CloudsConfig;
}

export interface SkySetup {
  readonly moonTexture: THREE.Texture;
  readonly moonBloodTexture: THREE.Texture;
  readonly cloudNoise: ArrayBuffer; // rg8, noiseSize squared
}

export interface SunUniforms {
  readonly uSunDirection: THREE.IUniform<THREE.Vector3>;
  readonly uSunRadius: THREE.IUniform<number>;
  readonly uSunGlowIntensity: THREE.IUniform<number>;
  readonly uSunColor: THREE.IUniform<THREE.Color>;
  readonly uSunGlowColor: THREE.IUniform<THREE.Color>;
  readonly uSunVisible: THREE.IUniform<number>;
}

export interface MoonUniforms {
  readonly uMoonDirection: THREE.IUniform<THREE.Vector3>;
  readonly uMoonRadius: THREE.IUniform<number>;
  readonly uMoonGlowSize: THREE.IUniform<number>;
  readonly uMoonGlowIntensity: THREE.IUniform<number>;
  readonly uMoonGlowColor: THREE.IUniform<THREE.Color>;
  readonly uMoonOpacity: THREE.IUniform<number>;
  readonly uMoonPhase: THREE.IUniform<number>;
  readonly uMoonColor: THREE.IUniform<THREE.Color>; // tints the disc on a blood moon
  readonly uIsBloodMoon: THREE.IUniform<number>;
}

export interface StarsUniforms {
  readonly uStarsDensity: THREE.IUniform<number>;
  readonly uStarsBrightness: THREE.IUniform<number>;
  readonly uStarsTwinkleSpeed: THREE.IUniform<number>;
  readonly uStarsTwinkleAmount: THREE.IUniform<number>;
  readonly uStarsColor: THREE.IUniform<THREE.Color>;
  readonly uStarsOpacity: THREE.IUniform<number>;
}
