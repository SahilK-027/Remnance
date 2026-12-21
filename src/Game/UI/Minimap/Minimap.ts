import './minimap.scss';
import * as THREE from 'three';
import { MARKERS, MINIMAP_ROUTES } from '../../../Config/mainMap';
import { MINIMAP } from '../../../Config/minimap';
import type {
  MapFogId,
  MapTile,
  MapTileId,
  MinimapEvents,
  MinimapView,
} from '../../../Types/minimap';
import type Assets from '../../Core/Assets';
import EventEmitter from '../../Core/EventEmitter';
import { cssHex } from '../../Utils/cssColor';
import { linkIcons } from '../../Utils/icons';
import { setPinLook } from '../../Utils/pinLook';
import { drawRegionBorders } from '../../Utils/regionBorders';
import {
  clonePart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import type MapRegions from './MapRegions';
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
  private readonly horse: SVGElement;
  private readonly wolf: HTMLElement;
  private readonly disc: HTMLElement;
  private readonly pins: HTMLElement[];
  private readonly routes: CanvasRenderingContext2D;
  private hasRoutes: boolean; // the routes canvas holds lines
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

  public readonly events: EventEmitter<MinimapEvents>;

  public constructor(attach: (element: HTMLElement) => void, assets: Assets) {
    this.element = elementFromTemplate(template, 'Minimap');
    this.terrain = templatePart(
      this.element,
      '.minimap-terrain',
      HTMLCanvasElement,
      'Minimap',
    );
    this.paint = Minimap.paintOf(this.terrain, 'canvas');
    this.fogCanvas = templatePart(
      this.element,
      '.minimap-fog',
      HTMLCanvasElement,
      'Minimap',
    );
    this.fog = Minimap.paintOf(this.fogCanvas, 'fog canvas');
    this.mask = new ImageData(MINIMAP.patchPixels, MINIMAP.patchPixels);
    this.maskPaint = Minimap.createMaskPaint();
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
    this.horse = templatePart(
      this.element,
      '.minimap-horse',
      SVGElement,
      'Minimap',
    );
    this.wolf = templatePart(
      this.element,
      '.minimap-wolf',
      HTMLElement,
      'Minimap',
    );
    this.pins = this.setPins();
    this.routes = Minimap.paintOf(
      templatePart(
        this.element,
        '.minimap-routes',
        HTMLCanvasElement,
        'Minimap',
      ),
      'routes canvas',
    );
    this.hasRoutes = false;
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
    this.disc = templatePart(
      this.element,
      '.minimap-disc',
      HTMLElement,
      'Minimap',
    );
    this.events = new EventEmitter();
    this.setCanvases();
    this.setElement(attach);
  }

  public get root(): HTMLElement {
    return this.element;
  }

  public async load(
    position: THREE.Vector3,
    regions: MapRegions,
  ): Promise<void> {
    this.regions = regions;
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
    this.placeRide(this.boat, view.boat, MINIMAP.boatInset, view, isRotating);
    this.placeRide(
      this.horse,
      view.horse,
      MINIMAP.horseInset,
      view,
      isRotating,
    );
    this.placeWolf(view, isRotating);
    this.placePins(view, isRotating);
    this.drawRoutes(view, isRotating);
  }

  public destroy(): void {
    for (const id of this.held) this.assets.release(id);
    this.held = [];
    this.disc.removeEventListener('click', this.onPress);
    this.events.destroy();
    this.element.remove();
  }

  private readonly onPress = (): void => {
    this.events.emit('pressed');
  };

  private setCanvases(): void {
    this.paint.imageSmoothingEnabled = false;
    this.fog.imageSmoothingEnabled = false;
  }

  private setElement(attach: (element: HTMLElement) => void): void {
    this.disc.addEventListener('click', this.onPress);
    linkIcons(this.element);
    this.element.hidden = true;
    attach(this.element);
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
    const span = MINIMAP.patchPixels - 1;
    const { x: centreX, z: centreZ } = this.patchCentre;
    drawRegionBorders(
      this.fog,
      regions,
      (x) => (0.5 - (x - centreX) / MINIMAP.patchSize) * span,
      (z) => ((z - centreZ) / MINIMAP.patchSize + 0.5) * span,
      {
        locked: MINIMAP.lockedBorder,
        shadow: MINIMAP.borderShadow,
        open: MINIMAP.openBorder,
      },
      span / MINIMAP.patchSize,
    );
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

  private placeRide(
    icon: SVGElement,
    point: MinimapView['boat'],
    inset: number,
    view: MinimapView,
    isRotating: boolean,
  ): void {
    if (!point) {
      icon.toggleAttribute('hidden', true);
      return;
    }
    const spot = this.project(view, point, isRotating);
    const rim = 0.5 - inset / Minimap.DISC;
    const isInside = Math.hypot(spot.x, spot.y) < rim;
    icon.toggleAttribute('hidden', !isInside);
    if (isInside) Minimap.place(icon, spot.x, spot.y);
  }

  private setPins(): HTMLElement[] {
    const layer = templatePart(
      this.element,
      '.minimap-blips',
      HTMLElement,
      'Minimap',
    );
    const pins: HTMLElement[] = [];
    for (let i = 0; i <= MARKERS.max; i++) {
      const pin = clonePart(this.element, 'pin', 'Minimap');
      layer.append(pin);
      pins.push(pin);
    }
    return pins;
  }

  private placePins(view: MinimapView, isRotating: boolean): void {
    const rim = 0.5 - MINIMAP_ROUTES.inset / Minimap.DISC;
    this.pins.forEach((element, index) => {
      const pin = view.pins[index];
      if (!pin) {
        element.hidden = true;
        return;
      }
      const spot = this.project(view, pin, isRotating);
      const isInside = Math.hypot(spot.x, spot.y) < rim;
      element.hidden = !isInside;
      if (!isInside) return;
      Minimap.place(element, spot.x, spot.y);
      setPinLook(element, pin.kind);
    });
  }

  private drawRoutes(view: MinimapView, isRotating: boolean): void {
    const paint = this.routes;
    const size = Minimap.DISC;
    if (view.pins.length === 0) {
      if (this.hasRoutes) paint.clearRect(0, 0, size, size);
      this.hasRoutes = false;
      return;
    }
    paint.clearRect(0, 0, size, size);
    this.hasRoutes = true;
    const centre = size / 2;
    paint.lineWidth = MINIMAP_ROUTES.width;
    paint.lineCap = 'round';
    paint.setLineDash(MINIMAP_ROUTES.dash);
    for (const pin of view.pins) {
      const spot = this.project(view, pin, isRotating);
      const distance = Math.hypot(spot.x, spot.y);
      const isOutside = distance > 0.5;
      const pull = isOutside ? 0.5 / distance : 1;
      paint.strokeStyle = cssHex(MARKERS.looks[pin.kind].color);
      paint.globalAlpha = isOutside
        ? MINIMAP_ROUTES.edgeAlpha
        : MINIMAP_ROUTES.alpha;
      paint.beginPath();
      paint.moveTo(centre, centre);
      paint.lineTo(
        centre + spot.x * pull * size,
        centre + spot.y * pull * size,
      );
      paint.stroke();
    }
    paint.setLineDash([]);
    paint.globalAlpha = 1;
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

  private static paintOf(
    canvas: HTMLCanvasElement,
    name: string,
  ): CanvasRenderingContext2D {
    const paint = canvas.getContext('2d');
    if (!paint) throw new Error(`Minimap ${name} has no 2d context`);
    return paint;
  }

  private static createMaskPaint(): OffscreenCanvasRenderingContext2D {
    const paint = new OffscreenCanvas(
      MINIMAP.patchPixels,
      MINIMAP.patchPixels,
    ).getContext('2d');
    if (!paint) throw new Error('Minimap mask has no 2d context');
    return paint;
  }
}
