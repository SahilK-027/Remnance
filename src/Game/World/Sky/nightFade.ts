import * as THREE from 'three';
import type { SunTiming } from '../../../Types/dayNight';
import type { FadeConfig } from '../../../Types/sky';

export function nightFade(
  hour: number,
  timing: SunTiming,
  fade: FadeConfig,
): number {
  const inStart = timing.duskEnd + fade.inAfterDusk;
  const inEnd = inStart + fade.inDuration;
  const outStart = timing.dawnStart - fade.outBeforeDawn;
  const outEnd = outStart + fade.outDuration;
  if (hour >= inStart && hour < inEnd) {
    return THREE.MathUtils.smoothstep(hour, inStart, inEnd);
  }
  if (hour >= inEnd || hour < outStart) return 1;
  if (hour < outEnd)
    return 1 - THREE.MathUtils.smoothstep(hour, outStart, outEnd);
  return 0;
}
