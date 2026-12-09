import { MAIN_MAP, MARKERS } from '../../../Config/mainMap';
import { TERRAIN } from '../../../Config/terrain';
import type { MapPoint, MarkerPin } from '../../../Types/mainMap';
import type Trail from '../../Systems/Trail/Trail';
import { cssHex } from '../../Utils/cssColor';
import { drawRegionBorders } from '../../Utils/regionBorders';
import type ForestCover from '../../World/Trees/ForestCover';
import type MapRegions from '../Minimap/MapRegions';
import type MapView from './MapView';

export default class MapOverlay {
  private static readonly DEEP_CHANNEL = 2;
  private static readonly CHANNELS = 4;

  private readonly canvas: HTMLCanvasElement;
  private readonly paint: CanvasRenderingContext2D;
  private readonly regions: MapRegions;
  private readonly cover: ForestCover;
  private readonly woods: ImageData; // canopy tint over deep forest
  private readonly woodsPaint: OffscreenCanvasRenderingContext2D;
  private readonly cellRegions: Int8Array; // region of each forest cover cell
  private woodsKey: string; // woken regions the tint was baked for

  public constructor(
    canvas: HTMLCanvasElement,
    regions: MapRegions,
    cover: ForestCover,
  ) {
    const paint = canvas.getContext('2d');
    if (!paint) throw new Error('MainMap routes canvas has no 2d context');
    this.canvas = canvas;
    this.paint = paint;
    this.regions = regions;
    this.cover = cover;
    this.woods = new ImageData(cover.size, cover.size);
    const woodsPaint = new OffscreenCanvas(cover.size, cover.size).getContext(
      '2d',
    );
    if (!woodsPaint) throw new Error('MainMap woods mask has no 2d context');
    this.woodsPaint = woodsPaint;
    this.cellRegions = this.setCellRegions();
    this.woodsKey = '';
  }

  public draw(
    view: MapView,
    woken: readonly number[],
    pins: readonly MarkerPin[],
    trail: Trail,
    player: MapPoint,
  ): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.paint.clearRect(0, 0, width, height);
    this.drawWoods(view, woken);
    drawRegionBorders(
      this.paint,
      this.regions,
      (x) => view.screenX(x),
      (z) => view.screenY(z),
      {
        locked: MAIN_MAP.lockedBorder,
        shadow: MAIN_MAP.borderShadow,
        open: MAIN_MAP.openBorder,
      },
      1,
    );
    this.drawTrail(view, trail);
    this.drawRoutes(view, pins, player);
  }

  private drawTrail(view: MapView, trail: Trail): void {
    if (!trail.isShown || trail.count < 2) return;
    const paint = this.paint;
    paint.strokeStyle = MAIN_MAP.trailColor;
    paint.lineWidth = MAIN_MAP.trailWidth;
    paint.globalAlpha = MAIN_MAP.trailAlpha;
    paint.lineCap = 'round';
    paint.lineJoin = 'round';
    paint.beginPath();
    for (let i = 0; i < trail.count; i++) {
      const [x, z] = trail.pointAt(i);
      if (i === 0) paint.moveTo(view.screenX(x), view.screenY(z));
      else paint.lineTo(view.screenX(x), view.screenY(z));
    }
    paint.stroke();
    paint.globalAlpha = 1;
  }

  private drawWoods(view: MapView, woken: readonly number[]): void {
    this.bakeWoods(woken);
    const half = TERRAIN.width / 2;
    const size = this.cover.size;
    const left = view.screenX(-half);
    const top = view.screenY(-half);
    this.paint.save();
    this.paint.setTransform(
      (view.screenX(half) - left) / size,
      0,
      0,
      (view.screenY(half) - top) / size,
      left,
      top,
    );
    this.paint.imageSmoothingEnabled = true;
    this.paint.imageSmoothingQuality = 'high';
    this.paint.drawImage(this.woodsPaint.canvas, 0, 0);
    this.paint.restore();
  }

  private bakeWoods(woken: readonly number[]): void {
    const key = woken.map((share) => (share >= 0.5 ? 1 : 0)).join('');
    if (key === this.woodsKey) return;
    this.woodsKey = key;
    const pixels = this.woods.data;
    const [red, green, blue] = MAIN_MAP.woodsColor;
    const data = this.cover.data;
    for (let i = 0; i < this.cellRegions.length; i++) {
      const deep =
        (data[i * MapOverlay.CHANNELS + MapOverlay.DEEP_CHANNEL] ?? 0) / 255;
      const share = Math.min(
        1,
        Math.max(0, (deep - MAIN_MAP.woodsThreshold) / MAIN_MAP.woodsRamp),
      );
      const strength = share * share * (3 - 2 * share);
      const isWoken = (woken[this.cellRegions[i] ?? -1] ?? 0) >= 0.5;
      pixels[i * 4] = red;
      pixels[i * 4 + 1] = green;
      pixels[i * 4 + 2] = blue;
      pixels[i * 4 + 3] =
        strength > 0 && isWoken
          ? Math.round(strength * MAIN_MAP.woodsAlpha)
          : 0;
    }
    this.woodsPaint.putImageData(this.woods, 0, 0);
  }

  private drawRoutes(
    view: MapView,
    pins: readonly MarkerPin[],
    player: MapPoint,
  ): void {
    if (pins.length === 0) return;
    const paint = this.paint;
    const fromX = view.screenX(player.x);
    const fromY = view.screenY(player.z);
    paint.lineWidth = MAIN_MAP.routeWidth;
    paint.globalAlpha = MAIN_MAP.routeAlpha;
    paint.lineCap = 'round';
    paint.lineJoin = 'round';
    paint.setLineDash(MAIN_MAP.routeDash);
    for (const pin of pins) {
      paint.strokeStyle = cssHex(MARKERS.looks[pin.kind].color);
      paint.beginPath();
      paint.moveTo(fromX, fromY);
      paint.lineTo(view.screenX(pin.x), view.screenY(pin.z));
      paint.stroke();
    }
    paint.setLineDash([]);
    paint.globalAlpha = 1;
  }

  private setCellRegions(): Int8Array {
    const size = this.cover.size;
    const width = TERRAIN.width;
    const regions = new Int8Array(size * size);
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        regions[row * size + column] = this.regions.regionAt(
          (column / size - 0.5) * width,
          (row / size - 0.5) * width,
        );
      }
    }
    return regions;
  }
}
