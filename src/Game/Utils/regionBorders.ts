import type { MapBorderStyle } from '../../Types/minimap';
import type MapRegions from '../UI/Minimap/MapRegions';

export function drawRegionBorders(
  paint: CanvasRenderingContext2D,
  regions: MapRegions,
  across: (x: number) => number,
  down: (z: number) => number,
  styles: {
    readonly locked: MapBorderStyle;
    readonly shadow: MapBorderStyle;
    readonly open: MapBorderStyle;
  },
  scale: number,
): void {
  const open = new Path2D();
  const locked = new Path2D();
  const { ends, pairs } = regions;
  for (let n = 0; n < pairs.length / 2; n++) {
    const a = pairs[n * 2] ?? -1;
    const b = pairs[n * 2 + 1] ?? -1;
    const path =
      a >= 0 && !regions.isOpen(a) && !regions.isOpen(b) ? locked : open;
    path.moveTo(across(ends[n * 4] ?? 0), down(ends[n * 4 + 1] ?? 0));
    path.lineTo(across(ends[n * 4 + 2] ?? 0), down(ends[n * 4 + 3] ?? 0));
  }
  paint.lineCap = 'round';
  strokeBorder(paint, locked, styles.locked, scale);
  strokeBorder(paint, open, styles.shadow, scale);
  strokeBorder(paint, open, styles.open, scale);
  paint.setLineDash([]);
  paint.globalAlpha = 1;
}

function strokeBorder(
  paint: CanvasRenderingContext2D,
  path: Path2D,
  style: MapBorderStyle,
  scale: number,
): void {
  paint.strokeStyle = style.color;
  paint.lineWidth = style.width * scale;
  paint.globalAlpha = style.alpha;
  paint.setLineDash(style.dash.map((length) => length * scale));
  paint.stroke(path);
}
