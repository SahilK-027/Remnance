const REFERENCE_FPS = 60; // shares are tuned per frame at this rate

export function frameShare(sharePerFrame: number, delta: number): number {
  return 1 - (1 - sharePerFrame) ** (delta * REFERENCE_FPS);
}
