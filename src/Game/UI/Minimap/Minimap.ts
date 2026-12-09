import './minimap.scss';
import * as THREE from 'three';
import { MINIMAP } from '../../../Config/minimap';
import type { MapTile, MapTileId, MinimapView } from '../../../Types/minimap';
import type Assets from '../../Core/Assets';
import { linkIcons } from '../../Utils/icons';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import template from './minimap.html?raw';

export default class Minimap {
  private static readonly DISC = 175; // px the disc was drawn at, insets are in these

  private readonly element: HTMLElement;
  private readonly terrain: HTMLCanvasElement;
  private readonly paint: CanvasRenderingContext2D;
  private readonly cone: SVGElement;
  private readonly arrow: SVGElement;
  private readonly compass: HTMLElement;
  private readonly notches: HTMLElement;
  private readonly boat: SVGElement;
  private readonly wolf: HTMLElement;
  private readonly assets: Assets;
  private readonly patchCentre: { x: number; z: number };
  private held: readonly MapTileId[]; // tiles the shown or loading patch needs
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

  public load(position: THREE.Vector3): Promise<void> {
    return this.movePatch(position.x, position.z);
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
    this.isLoading = true;
    try {
      await this.assets.load(tiles.map((tile) => tile.id));
    } finally {
      this.isLoading = false;
    }
    this.paintPatch(column, row, tiles);
    for (const id of this.held) {
      if (!tiles.some((tile) => tile.id === id)) this.assets.release(id);
    }
    this.held = tiles.map((tile) => tile.id);
    this.patchCentre.x = MINIMAP.origin - (column + half) * MINIMAP.pitch;
    this.patchCentre.z = -MINIMAP.origin + (row + half) * MINIMAP.pitch;
    this.placeTerrain(this.shownAt, this.shownRotating, this.shownDegrees);
  }

  private paintPatch(
    column: number,
    row: number,
    tiles: readonly MapTile[],
  ): void {
    const size = MINIMAP.patchPixels;
    const tileSize = MINIMAP.tilePixels;
    for (const tile of tiles) {
      const left = Math.max(column, tile.column * tileSize);
      const top = Math.max(row, tile.row * tileSize);
      const right = Math.min(column + size, (tile.column + 1) * tileSize);
      const bottom = Math.min(row + size, (tile.row + 1) * tileSize);
      if (right <= left || bottom <= top) continue;
      this.paint.drawImage(
        this.assets.get(tile.id),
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
        if (id) tiles.push({ id, column: tileColumn, row: tileRow });
      }
    }
    return tiles;
  }
}
