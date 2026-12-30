import {
  DEEP_WOODS,
  MAIN_MAP,
  MAP_ICONS,
  MAP_NAMES,
  MAP_TRIALS,
} from '../../../Config/mainMap';
import { REGIONS } from '../../../Config/regions';
import { SHRINES } from '../../../Config/shrines';
import { VILLAGES } from '../../../Config/villages';
import type {
  MapIconEntry,
  MapIconKind,
  MapNameKind,
  MapPoint,
} from '../../../Types/mainMap';
import type { RegionPoint } from '../../../Types/regions';
import type { VillageId } from '../../../Types/villages';
import { cssHex } from '../../Utils/cssColor';
import { linkIcons } from '../../Utils/icons';
import { clonePart, templatePart } from '../../Utils/template';
import type MapRegions from '../Minimap/MapRegions';
import type MapView from './MapView';

export default class MapIcons {
  private static readonly NAME_RANK: Readonly<Record<MapNameKind, number>> = {
    region: 0,
    water: 1,
    place: 2,
  };

  private readonly layer: HTMLElement;
  private readonly root: HTMLElement;
  private readonly regions: MapRegions;
  private readonly entries: MapIconEntry[];
  private readonly boat: MapIconEntry;
  private readonly horse: MapIconEntry;
  private readonly wolf: MapIconEntry;
  private readonly taken: number[][]; // screen boxes names must not cover
  private readonly shownNames: MapIconEntry[];

  public constructor(
    root: HTMLElement,
    regions: MapRegions,
    seeds: readonly RegionPoint[],
    shrines: Float32Array,
    springs: Float32Array | null,
    isVillageSeen: (id: VillageId) => boolean,
  ) {
    this.root = root;
    this.layer = templatePart(root, '.main-map-icons', HTMLElement, 'MainMap');
    this.regions = regions;
    this.entries = [];
    this.taken = [];
    this.shownNames = [];
    this.setShrines(shrines);
    this.boat = this.addIcon('boat', 0, 0, false);
    this.horse = this.addIcon('horse', 0, 0, false);
    this.wolf = this.addIcon('wolf', 0, 0, false);
    this.setPoints('spring', springs ?? new Float32Array());
    this.setWoods();
    this.setTrials();
    this.setNames(seeds);
    this.setVillages(isVillageSeen);
  }

  public update(
    view: MapView,
    open: readonly number[],
    woken: readonly number[],
    frontier: number,
    waking: number,
    player: MapPoint,
    boat: MapPoint | null,
    horse: MapPoint | null,
    wolf: MapPoint | null,
  ): void {
    this.follow(this.boat, boat);
    this.follow(this.horse, horse);
    this.follow(this.wolf, wolf);
    const width = window.innerWidth;
    const height = window.innerHeight;
    const pad = MAIN_MAP.edgePad;
    this.shownNames.length = 0;
    for (const entry of this.entries) {
      const x = view.screenX(entry.x);
      const y = view.screenY(entry.z);
      const isAwake = (woken[entry.region] ?? 0) >= 0.5;
      if (isAwake !== entry.isAwake) {
        if (isAwake && entry.isAwake === false && waking === entry.region)
          MapIcons.pop(entry.element);
        entry.isAwake = isAwake;
        if (entry.label) entry.label.hidden = !isAwake;
      }
      const isShown =
        (entry.kind !== 'boat' || boat !== null) &&
        (entry.kind !== 'horse' || horse !== null) &&
        (entry.kind !== 'wolf' || wolf !== null) &&
        open[entry.region] === 1 &&
        !(entry.needsWoken && !isAwake) &&
        (entry.isKnown?.() ?? true) &&
        !(
          entry.name !== null &&
          entry.name !== 'region' &&
          view.zoom > MAIN_MAP.smallNameZoom
        ) &&
        x > pad &&
        x < width - pad &&
        y > pad + MAIN_MAP.barPad &&
        y < height - pad - MAIN_MAP.barPad;
      if (entry.reticle) entry.reticle.hidden = entry.region !== frontier;
      if (entry.name !== null) {
        if (isShown) {
          entry.element.style.left = `${String(x)}px`;
          entry.element.style.top = `${String(y)}px`;
          this.shownNames.push(entry);
        } else entry.element.hidden = true;
        continue;
      }
      entry.element.hidden = !isShown;
      if (isShown) {
        entry.element.style.left = `${String(x)}px`;
        entry.element.style.top = `${String(y)}px`;
      }
    }
    if (this.shownNames.length > 0)
      this.placeNames(view, view.screenX(player.x), view.screenY(player.z));
  }

  public destroy(): void {
    this.layer.replaceChildren();
  }

  private setWoods(): void {
    this.wolf.element.classList.add('pulse');
    for (const woods of DEEP_WOODS)
      this.addIcon('woods', woods.x, woods.z, true);
  }

  private setTrials(): void {
    for (const { kind, x, z } of MAP_TRIALS) this.addIcon(kind, x, z, false);
  }

  private setShrines(positions: Float32Array): void {
    SHRINES.sites.forEach((site, index) => {
      const x = positions[index * 2] ?? 0;
      const z = positions[index * 2 + 1] ?? 0;
      const entry = this.addIcon('shrine', x, z, false, site);
      const disc = entry.element.querySelector('.map-mark-disc');
      const halo = clonePart(this.root, 'halo', 'MainMap');
      entry.element.prepend(halo);
      if (entry.reticle) disc?.append(entry.reticle);
    });
  }

  private setPoints(kind: MapIconKind, positions: Float32Array): void {
    for (let i = 0; i + 1 < positions.length; i += 2) {
      this.addIcon(kind, positions[i] ?? 0, positions[i + 1] ?? 0, true);
    }
  }

  private setNames(seeds: readonly RegionPoint[]): void {
    REGIONS.titles.forEach((title, region) => {
      const seed = seeds[region];
      if (!seed) return;
      this.addName(
        title,
        'region',
        seed.x * MAP_NAMES.titlePush,
        seed.z * MAP_NAMES.titlePush,
        region,
        0,
      );
    });
    for (const water of MAP_NAMES.water) {
      this.addName(
        water.name,
        'water',
        water.x,
        water.z,
        water.region,
        water.angle,
      );
    }
    for (const place of MAP_NAMES.places) {
      this.addName(place.name, 'place', place.x, place.z, place.region, 0);
    }
  }

  private setVillages(isSeen: (id: VillageId) => boolean): void {
    for (const { id, name, x, z, middle, region } of VILLAGES.sites)
      this.addName(name, 'place', x + middle, z, region, 0, () => isSeen(id));
  }

  private addIcon(
    kind: MapIconKind,
    x: number,
    z: number,
    needsWoken: boolean,
    shrine?: { readonly name: string; readonly color: number },
  ): MapIconEntry {
    const element = clonePart(this.root, 'icon', 'MainMap');
    const look = MAP_ICONS[kind];
    const color = shrine ? cssHex(shrine.color) : look.color;
    element.style.setProperty('--color', color);
    element.querySelector('use')?.setAttribute('data-icon', `map-${kind}`);
    linkIcons(element);
    const label = element.querySelector<HTMLElement>('.map-mark-label');
    if (label) label.textContent = shrine ? shrine.name : look.label;
    this.layer.append(element);
    const entry: MapIconEntry = {
      element,
      kind,
      name: null,
      reticle:
        kind === 'shrine' ? clonePart(this.root, 'reticle', 'MainMap') : null,
      label: kind === 'shrine' ? label : null,
      needsWoken,
      isKnown: null,
      angle: 0,
      x,
      z,
      region: this.regions.regionAt(x, z),
      isAwake: null,
      width: 0,
      height: 0,
      tilt: 0,
    };
    this.entries.push(entry);
    return entry;
  }

  private addName(
    text: string,
    kind: MapNameKind,
    x: number,
    z: number,
    region: number,
    angle: number,
    isKnown: (() => boolean) | null = null,
  ): void {
    const element = clonePart(this.root, 'name', 'MainMap');
    element.classList.add(kind);
    element.textContent = text;
    this.layer.append(element);
    this.entries.push({
      element,
      kind: null,
      name: kind,
      reticle: null,
      label: null,
      needsWoken: isKnown === null,
      isKnown,
      angle,
      x,
      z,
      region,
      isAwake: null,
      width: 0,
      height: 0,
      tilt: 0,
    });
  }

  private follow(entry: MapIconEntry, point: MapPoint | null): void {
    if (!point) return;
    entry.x = point.x;
    entry.z = point.z;
    entry.region = this.regions.regionAt(point.x, point.z);
  }

  private placeNames(view: MapView, playerX: number, playerY: number): void {
    const margin = MAIN_MAP.iconMargin;
    this.taken.length = 0;
    for (const entry of this.entries) {
      if (entry.name !== null || entry.element.hidden) continue;
      const box = entry.element.getBoundingClientRect();
      this.taken.push([
        box.left - margin,
        box.top - margin,
        box.right + margin,
        box.bottom + margin,
      ]);
    }
    const clear = MAIN_MAP.playerClear;
    this.taken.push([
      playerX - clear,
      playerY - clear,
      playerX + clear,
      playerY + clear,
    ]);
    this.shownNames.sort(
      (a, b) =>
        MapIcons.NAME_RANK[a.name ?? 'place'] -
        MapIcons.NAME_RANK[b.name ?? 'place'],
    );
    const isFontReady = document.fonts.status !== 'loading';
    for (const entry of this.shownNames)
      this.placeName(view, entry, isFontReady);
  }

  private placeName(
    view: MapView,
    entry: MapIconEntry,
    isFontReady: boolean,
  ): void {
    const element = entry.element;
    const x = view.screenX(entry.x);
    const y = view.screenY(entry.z);
    let width = entry.width;
    let height = entry.height;
    if (width === 0) {
      element.hidden = false;
      width = element.offsetWidth;
      height = element.offsetHeight;
      if (isFontReady) {
        entry.width = width;
        entry.height = height;
      }
    }
    this.tilt(view, entry);
    const angle = (entry.tilt * Math.PI) / 180;
    const boxWidth =
      Math.abs(width * Math.cos(angle)) + Math.abs(height * Math.sin(angle));
    const boxHeight =
      Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle));
    const gap = MAIN_MAP.labelGap;
    const slide = boxWidth / 2 + MAIN_MAP.labelSlide;
    const offsets =
      entry.name === 'region'
        ? [
            [0, 0],
            [0, boxHeight + gap],
            [0, -(boxHeight + gap)],
            [slide, 0],
            [-slide, 0],
          ]
        : [
            [0, 0],
            [0, boxHeight + gap],
            [0, -(boxHeight + gap)],
          ];
    for (const [offsetX = 0, offsetY = 0] of offsets) {
      const left = x + offsetX - boxWidth / 2;
      const top = y + offsetY - boxHeight / 2;
      const right = left + boxWidth;
      const bottom = top + boxHeight;
      const blocked = this.taken.some(
        ([takenLeft = 0, takenTop = 0, takenRight = 0, takenBottom = 0]) =>
          left < takenRight &&
          right > takenLeft &&
          top < takenBottom &&
          bottom > takenTop,
      );
      if (blocked) continue;
      element.hidden = false;
      element.style.left = `${String(x + offsetX)}px`;
      element.style.top = `${String(y + offsetY)}px`;
      this.taken.push([left, top, right, bottom]);
      return;
    }
    element.hidden = true;
  }

  private tilt(view: MapView, entry: MapIconEntry): void {
    if (!entry.angle) return;
    const alongX = Math.cos(entry.angle) * MAIN_MAP.streamSpan;
    const alongZ = Math.sin(entry.angle) * MAIN_MAP.streamSpan;
    const dx = view.screenX(entry.x + alongX) - view.screenX(entry.x - alongX);
    const dy = view.screenY(entry.z + alongZ) - view.screenY(entry.z - alongZ);
    let degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (degrees > 90) degrees -= 180;
    else if (degrees < -90) degrees += 180;
    const tilt = Math.round(
      Math.max(-MAIN_MAP.maxTilt, Math.min(MAIN_MAP.maxTilt, degrees)),
    );
    if (tilt === entry.tilt) return;
    entry.tilt = tilt;
    entry.element.style.transform = `translate(-50%, -50%) rotate(${String(tilt)}deg)`;
  }

  private static pop(element: HTMLElement): void {
    element.classList.remove('pop');
    requestAnimationFrame(() => {
      element.classList.add('pop');
    });
  }
}
