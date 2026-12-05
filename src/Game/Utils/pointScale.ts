const POINT_SCALE = 0.5; // gl_PointSize per unit of projected size, half the drawing-buffer height

export function pointScale(height: number, dpr: number): number {
  return height * dpr * POINT_SCALE;
}
