export interface PlayerConfig {
  readonly radius: number;
  readonly height: number;
  readonly walkSpeed: number;
  readonly sprintMultiplier: number;
  readonly turnSpeed: number;
  readonly linearDamping: number;
  readonly friction: number;
  readonly density: number;
  readonly maxStepHeight: number;
  readonly crossfadeTime: number;
}

export type PlayerClip = 'idle' | 'run' | 'sprint';
