import './minimap.scss';
import * as THREE from 'three';
import { MINIMAP } from '../../../Config/minimap';
import type {
  MapBorderStyle,
  MapFogId,
  MapTile,
  MapTileId,
  MinimapView,
} from '../../../Types/minimap';
import type Assets from '../../Core/Assets';
import { linkIcons } from '../../Utils/icons';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import MapRegions from './MapRegions';
import template from './minimap.html?raw';

export default class Minimap {
  private static readonly DISC = 175; // px the disc was drawn at, insets are in these

  private readonly element: HTMLElement;
  private readonly terrain: HTMLCanvasElement;
  private readonly paint: CanvasRenderingContext2D;
  private readonly fogCanvas: HTMLCanvasElement;
  private readonly fog: CanvasRenderingContext2D;
  private readonly mask: ImageData; // fog alpha for the patch
  private readonly maskPaint: OffscreenCanvasRenderingContext2D; // holds the mask to cut the fog ink with
  private readonly cone: SVGElement;
  private readonly arrow: SVGElement;
  private readonly compass: HTMLElement;
  private readonly notches: HTMLElement;
  private readonly boat: SVGElement;
  private readonly wolf: HTMLElement;
  private readonly assets: Assets;
  private readonly patchCentre: { x: number; z: number };
  private held: readonly (MapTileId | MapFogId)[]; // tiles the shown patch needs
  private regions: MapRegions | null;
  private patchColumn: number; // baked grid column of patch pixel 0
  private patchRow: number;
  private shownOpen: number; // open region count the fog was painted for
  private isLoading: boolean;
  private sinceTick: number; // s since the last transform write
  private heading: number; // radians, eased camera heading
  private shownTerrain: string;
  private readonly shownAt: THREE.Vector3; // Inyo's map position at the last terrain write
  private shownRotating: boolean;
  private shownDegrees: number;
  private shownCompass: string;

  public constructor(attach: (element: HTMLElement) => void, assets: Assets) {
    this.element = elementFromTemplate(template, 'Minimap');
    this.terrain = templatePart(
      this.element,
      '.minimap-terrain',
      HTMLCanvasElement,
      'Minimap',
    );
    const paint = this.terrain.getContext('2d');
    if (!paint) throw new Error('Minimap canvas has no 2d context');
    this.paint = paint;
    this.paint.imageSmoothingEnabled = false;
    this.fogCanvas = templatePart(
      this.element,
      '.minimap-fog',
      HTMLCanvasElement,
      'Minimap',
    );
    const fog = this.fogCanvas.getContext('2d');
    if (!fog) throw new Error('Minimap fog canvas has no 2d context');
    this.fog = fog;
    this.fog.imageSmoothingEnabled = false;
    this.mask = new ImageData(MINIMAP.patchPixels, MINIMAP.patchPixels);
    const maskPaint = new OffscreenCanvas(
      MINIMAP.patchPixels,
      MINIMAP.patchPixels,
    ).getContext('2d');
    if (!maskPaint) throw new Error('Minimap mask has no 2d context');
    this.maskPaint = maskPaint;
    this.regions = null;
    this.patchColumn = 0;
    this.patchRow = 0;
    this.shownOpen = -1;
    this.cone = templatePart(
      this.element,
      '.minimap-cone',
      SVGElement,
      'Minimap',
    );
    this.arrow = templatePart(
      this.element,
      '.minimap-arrow',
      SVGElement,
      'Minimap',
    );
    this.compass = templatePart(
      this.element,
      '.minimap-compass',
      HTMLElement,
      'Minimap',
    );
    this.notches = templatePart(
      this.element,
      '.minimap-notches',
      HTMLElement,
      'Minimap',
    );
    this.boat = templatePart(
      this.element,
      '.minimap-boat',
      SVGElement,
      'Minimap',
    );
    this.wolf = templatePart(
      this.element,
      '.minimap-wolf',
      HTMLElement,
      'Minimap',
    );
    this.assets = assets;
    this.patchCentre = { x: Number.POSITIVE_INFINITY, z: 0 };
    this.held = [];
    this.isLoading = false;
    this.sinceTick = Number.POSITIVE_INFINITY;
    this.heading = 0;
    this.shownTerrain = '';
    this.shownAt = new THREE.Vector3();
    this.shownRotating = false;
    this.shownDegrees = 0;
    this.shownCompass = '';
    linkIcons(this.element);
    this.element.hidden = true;
    attach(this.element);
  }

  public get root(): HTMLElement {
    return this.element;
  }

  public async load(position: THREE.Vector3): Promise<void> {
    await this.assets.load(['mapRegions']);
    this.regions = new MapRegions(this.assets.get('mapRegions'));
    await this.movePatch(position.x, position.z);
  }

  public show(visible: boolean): void {
    this.element.hidden = !visible;
  }

  public update(delta: number, view: MinimapView): void {
    this.sinceTick += delta;
    if (this.sinceTick < 1 / MINIMAP.tickRate) return;
    const step = Math.min(this.sinceTick, 1);
    this.sinceTick = 0;
    this.turn(view.forward, step);
    this.followPatch(view.position);
    this.followUnlocks(view.unlocked);
    const isRotating = view.mode === 'rotate';
    const degrees = THREE.MathUtils.radToDeg(this.heading);
    this.placeTerrain(view.position, isRotating, degrees);
    this.placeCompass(isRotating ? `rotate(${degrees.toFixed(2)}deg)` : 'none');
    this.cone.style.transform = isRotating
      ? 'none'
      : `rotate(${(-degrees).toFixed(2)}deg)`;
    this.arrow.style.transform = isRotating
      ? 'translate(-50%, -50%)'
      : `translate(-50%, -50%) rotate(${(-degrees).toFixed(2)}deg)`;
    this.placeBoat(view, isRotating);
    this.placeWolf(view, isRotating);
  }

  public destroy(): void {
    for (const id of this.held) this.assets.release(id);
    this.held = [];
    this.assets.release('mapRegions');
    this.element.remove();
  }

  private turn(forward: THREE.Vector3, step: number): void {
    const target = Math.atan2(forward.x, forward.z);
    let difference = target - this.heading;
    if (difference > Math.PI) difference -= Math.PI * 2;
    if (difference < -Math.PI) difference += Math.PI * 2;
    this.heading += difference * MINIMAP.turnRate * step;
    if (this.heading > Math.PI) this.heading -= Math.PI * 2;
    if (this.heading < -Math.PI) this.heading += Math.PI * 2;
  }

  private followUnlocks(unlocked: readonly number[]): void {
    if (!this.regions || unlocked.length === this.shownOpen) return;
    this.regions.setOpen(unlocked);
    this.shownOpen = unlocked.length;
    if (!this.isLoading) this.paintFog(this.regions);
  }

  private followPatch(position: THREE.Vector3): void {
    if (this.isLoading) return;
    const driftX = position.x - this.patchCentre.x;
    const driftZ = position.z - this.patchCentre.z;
    if (Math.hypot(driftX, driftZ) <= MINIMAP.rebake) return;
    this.movePatch(position.x, position.z).catch(console.error);
  }

  private async movePatch(x: number, z: number): Promise<void> {
    const half = (MINIMAP.patchPixels - 1) / 2;
    const column = Math.round((MINIMAP.origin - x) / MINIMAP.pitch - half);
    const row = Math.round((z + MINIMAP.origin) / MINIMAP.pitch - half);
    const tiles = Minimap.tilesFor(column, row);
    const ids = tiles.flatMap((tile) =>
      tile.fog ? [tile.id, tile.fog] : [tile.id],
    );
    this.isLoading = true;
    try {
      await this.assets.load(ids);
    } finally {
      this.isLoading = false;
    }
    this.patchColumn = column;
    this.patchRow = row;
    this.patchCentre.x = MINIMAP.origin - (column + half) * MINIMAP.pitch;
    this.patchCentre.z = -MINIMAP.origin + (row + half) * MINIMAP.pitch;
    this.paintTiles(this.paint, tiles, (tile) => tile.id);
    if (this.regions) this.paintFog(this.regions);
    for (const id of this.held) {
      if (!ids.includes(id)) this.assets.release(id);
    }
    this.held = ids;
    this.placeTerrain(this.shownAt, this.shownRotating, this.shownDegrees);
  }

  private paintFog(regions: MapRegions): void {
    const size = MINIMAP.patchPixels;
    const alpha = this.mask.data;
    for (let y = 0; y < size; y++) {
      const z = -MINIMAP.origin + (this.patchRow + y) * MINIMAP.pitch;
      for (let x = 0; x < size; x++) {
        const worldX = MINIMAP.origin - (this.patchColumn + x) * MINIMAP.pitch;
        alpha[(y * size + x) * 4 + 3] = Math.round(
          255 * (1 - regions.visibility(worldX, z)),
        );
      }
    }
    this.maskPaint.putImageData(this.mask, 0, 0);
    this.fog.clearRect(0, 0, size, size);
    this.paintTiles(
      this.fog,
      Minimap.tilesFor(this.patchColumn, this.patchRow),
      (tile) => tile.fog,
    );
    this.fog.globalCompositeOperation = 'destination-in';
    this.fog.drawImage(this.maskPaint.canvas, 0, 0);
    this.fog.globalCompositeOperation = 'source-over';
    this.paintBorders(regions);
  }

  private paintBorders(regions: MapRegions): void {
    const scale = (MINIMAP.patchPixels - 1) / MINIMAP.patchSize;
    const { x: centreX, z: centreZ } = this.patchCentre;
    const open = new Path2D();
    const locked = new Path2D();
    const { ends, pairs } = regions;
    for (let n = 0; n < pairs.length / 2; n++) {
      const a = pairs[n * 2] ?? -1;
      const b = pairs[n * 2 + 1] ?? -1;
      const isLocked = a >= 0 && !regions.isOpen(a) && !regions.isOpen(b);
      const path = isLocked ? locked : open;
      path.moveTo(
        (0.5 - ((ends[n * 4] ?? 0) - centreX) / MINIMAP.patchSize) *
          (MINIMAP.patchPixels - 1),
        (((ends[n * 4 + 1] ?? 0) - centreZ) / MINIMAP.patchSize + 0.5) *
          (MINIMAP.patchPixels - 1),
      );
      path.lineTo(
        (0.5 - ((ends[n * 4 + 2] ?? 0) - centreX) / MINIMAP.patchSize) *
          (MINIMAP.patchPixels - 1),
        (((ends[n * 4 + 3] ?? 0) - centreZ) / MINIMAP.patchSize + 0.5) *
          (MINIMAP.patchPixels - 1),
      );
    }
    this.fog.lineCap = 'round';
    this.strokeBorder(locked, MINIMAP.lockedBorder, scale);
    this.strokeBorder(open, MINIMAP.borderShadow, scale);
    this.strokeBorder(open, MINIMAP.openBorder, scale);
    this.fog.setLineDash([]);
    this.fog.globalAlpha = 1;
  }

  private strokeBorder(
    path: Path2D,
    style: MapBorderStyle,
    scale: number,
  ): void {
    this.fog.strokeStyle = style.color;
    this.fog.lineWidth = style.width * scale;
    this.fog.globalAlpha = style.alpha;
    this.fog.setLineDash(style.dash.map((length) => length * scale));
    this.fog.stroke(path);
  }

  private paintTiles(
    paint: CanvasRenderingContext2D,
    tiles: readonly MapTile[],
    pick: (tile: MapTile) => MapTileId | MapFogId | null,
  ): void {
    const column = this.patchColumn;
    const row = this.patchRow;
    const size = MINIMAP.patchPixels;
    const tileSize = MINIMAP.tilePixels;
    for (const tile of tiles) {
      const id = pick(tile);
      if (!id) continue;
      const left = Math.max(column, tile.column * tileSize);
      const top = Math.max(row, tile.row * tileSize);
      const right = Math.min(column + size, (tile.column + 1) * tileSize);
      const bottom = Math.min(row + size, (tile.row + 1) * tileSize);
      if (right <= left || bottom <= top) continue;
      paint.drawImage(
        this.assets.get(id),
        left - tile.column * tileSize,
        top - tile.row * tileSize,
        right - left,
        bottom - top,
        left - column,
        top - row,
        right - left,
        bottom - top,
      );
    }
  }

  private placeTerrain(
    position: THREE.Vector3,
    isRotating: boolean,
    degrees: number,
  ): void {
    this.shownAt.copy(position);
    this.shownRotating = isRotating;
    this.shownDegrees = degrees;
    const zoom = MINIMAP.patchSize / (MINIMAP.viewRadius * 2);
    const alongX = (position.x - this.patchCentre.x) / MINIMAP.patchSize + 0.5;
    const alongZ = (position.z - this.patchCentre.z) / MINIMAP.patchSize + 0.5;
    const pan = `translate(${(50 - (1 - alongX) * 100).toFixed(3)}%, ${(50 - alongZ * 100).toFixed(3)}%)`;
    const turn = isRotating ? ` rotate(${degrees.toFixed(2)}deg)` : '';
    const transform = `translate(-50%, -50%)${turn} scaleY(-1) scale(${String(zoom)}) ${pan}`;
    if (transform === this.shownTerrain) return;
    this.shownTerrain = transform;
    this.terrain.style.transform = transform;
    this.fogCanvas.style.transform = transform;
  }

  private placeCompass(transform: string): void {
    if (transform === this.shownCompass) return;
    this.shownCompass = transform;
    this.compass.style.transform = transform;
    this.notches.style.transform = transform;
  }

  private placeBoat(view: MinimapView, isRotating: boolean): void {
    if (!view.boat) {
      this.boat.toggleAttribute('hidden', true);
      return;
    }
    const spot = this.project(view, view.boat, isRotating);
    const rim = 0.5 - MINIMAP.boatInset / Minimap.DISC;
    const isInside = Math.hypot(spot.x, spot.y) < rim;
    this.boat.toggleAttribute('hidden', !isInside);
    if (isInside) Minimap.place(this.boat, spot.x, spot.y);
  }

  private placeWolf(view: MinimapView, isRotating: boolean): void {
    this.wolf.hidden = view.wolf === null;
    if (!view.wolf) return;
    const spot = this.project(view, view.wolf, isRotating);
    const rim = 0.5 - MINIMAP.wolfInset / Minimap.DISC;
    const distance = Math.hypot(spot.x, spot.y);
    const pull = distance > rim ? rim / distance : 1;
    Minimap.place(this.wolf, spot.x * pull, spot.y * pull);
  }

  private project(
    view: MinimapView,
    point: { readonly x: number; readonly z: number },
    isRotating: boolean,
  ): { x: number; y: number } {
    const span = MINIMAP.viewRadius * 2;
    let across = -(point.x - view.position.x) / span;
    let up = (point.z - view.position.z) / span;
    if (isRotating) {
      const cos = Math.cos(-this.heading);
      const sin = Math.sin(-this.heading);
      const turned = across * cos - up * sin;
      up = across * sin + up * cos;
      across = turned;
    }
    return { x: across, y: -up };
  }

  private static place(
    item: HTMLElement | SVGElement,
    x: number,
    y: number,
  ): void {
    item.style.left = `${((0.5 + x) * 100).toFixed(2)}%`;
    item.style.top = `${((0.5 + y) * 100).toFixed(2)}%`;
  }

  private static tilesFor(column: number, row: number): MapTile[] {
    const last = MINIMAP.tiles.length - 1;
    const tileOf = (pixel: number): number =>
      THREE.MathUtils.clamp(Math.floor(pixel / MINIMAP.tilePixels), 0, last);
    const tiles: MapTile[] = [];
    const span = MINIMAP.patchPixels - 1;
    for (let tileRow = tileOf(row); tileRow <= tileOf(row + span); tileRow++) {
      for (
        let tileColumn = tileOf(column);
        tileColumn <= tileOf(column + span);
        tileColumn++
      ) {
        const id = MINIMAP.tiles[tileRow]?.[tileColumn];
        const fog = MINIMAP.fogTiles[tileRow]?.[tileColumn];
        if (id)
          tiles.push({
            id,
            fog: fog ?? null,
            column: tileColumn,
            row: tileRow,
          });
      }
    }
    return tiles;
  }
}
