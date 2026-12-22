const POINT_SCALE = 0.5;

export function pointScale(height: number, dpr: number): number {
  return height * dpr * POINT_SCALE;
}
