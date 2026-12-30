import './mainMap.scss';
import * as THREE from 'three';
import { MAIN_MAP, MARKERS } from '../../../Config/mainMap';
import { TERRAIN } from '../../../Config/terrain';
import type {
  MainMapEvents,
  MainMapSetup,
  MainMapView,
  MapJump,
  MapReveal,
  MapTween,
  MapWake,
} from '../../../Types/mainMap';
import EventEmitter from '../../Core/EventEmitter';
import type Exploration from '../../Systems/Exploration/Exploration';
import type Markers from '../../Systems/Markers/Markers';
import type RegionUnlock from '../../Systems/RegionUnlock/RegionUnlock';
import type Trail from '../../Systems/Trail/Trail';
import { linkIcons } from '../../Utils/icons';
import { setPinLook } from '../../Utils/pinLook';
import {
  clonePart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import type MapRegions from '../Minimap/MapRegions';
import MapIcons from './MapIcons';
import MapOverlay from './MapOverlay';
import MapSlate from './MapSlate';
import MapView from './MapView';
import template from './mainMap.html?raw';

export default class MainMap {
  private static readonly MAX_STEP = 0.05;
  private static readonly REFERENCE_FPS = 60; // pan velocity and damping are per frame at this rate
  private static readonly ZOOM_IN_KEYS = ['Equal', 'NumpadAdd'];
  private static readonly ZOOM_OUT_KEYS = ['Minus', 'NumpadSubtract'];

  private readonly element: HTMLElement;
  private readonly surface: HTMLElement;
  private readonly routes: HTMLCanvasElement;
  private readonly arrow: SVGElement;
  private readonly pins: HTMLElement[];
  private readonly markers: Markers;
  private readonly trail: Trail;
  private readonly exploration: Exploration;
  private readonly trailButton: HTMLElement;
  private readonly notice: HTMLElement;
  private readonly pressed: { x: number; y: number };
  private readonly last: { x: number; y: number };
  private readonly velocity: { x: number; z: number }; // map units per 60 fps frame
  private readonly shownAt: { x: number; z: number };
  private readonly pending: number[];
  private view: MapView | null;
  private icons: MapIcons | null;
  private overlay: MapOverlay | null;
  private slate: MapSlate | null;
  private renderer: THREE.WebGLRenderer | null;
  private regions: MapRegions | null;
  private unlock: RegionUnlock | null;
  private seeds: MainMapSetup['seeds'];
  private isOpenValue: boolean;
  private isDragging: boolean;
  private pinch: number;
  private zoomHeld: number; // -1 zooming in, 1 out, 0 neither
  private lastTime: number;
  private tween: MapTween | null;
  private reveal: MapReveal | null;
  private wake: MapWake | null;
  private isHolding: boolean;
  private shownChanges: number;
  private overlayChanges: number;
  private heading: number;
  private noticeLeft: number;

  public readonly events: EventEmitter<MainMapEvents>;

  public constructor(markers: Markers, trail: Trail, exploration: Exploration) {
    this.element = elementFromTemplate(template, 'MainMap');
    const part = (selector: string): HTMLElement =>
      templatePart(this.element, selector, HTMLElement, 'MainMap');
    this.surface = part('.main-map-surface');
    this.routes = templatePart(
      this.element,
      '.main-map-routes',
      HTMLCanvasElement,
      'MainMap',
    );
    this.arrow = templatePart(
      this.element,
      '.main-map-arrow',
      SVGElement,
      'MainMap',
    );
    this.markers = markers;
    this.trail = trail;
    this.exploration = exploration;
    this.trailButton = part('[data-act="trail"]');
    this.notice = part('.main-map-notice');
    this.notice.textContent = MARKERS.full;
    this.pins = this.setPins(part('.main-map-markers'));
    this.pressed = { x: 0, y: 0 };
    this.last = { x: 0, y: 0 };
    this.velocity = { x: 0, z: 0 };
    this.shownAt = { x: Number.NaN, z: 0 };
    this.pending = [];
    this.view = null;
    this.icons = null;
    this.overlay = null;
    this.slate = null;
    this.renderer = null;
    this.regions = null;
    this.unlock = null;
    this.seeds = [];
    this.isOpenValue = false;
    this.isDragging = false;
    this.pinch = 0;
    this.zoomHeld = 0;
    this.lastTime = 0;
    this.tween = null;
    this.reveal = null;
    this.wake = null;
    this.isHolding = false;
    this.shownChanges = -1;
    this.overlayChanges = 0;
    this.heading = 0;
    this.noticeLeft = 0;
    this.events = new EventEmitter();
    this.setListeners();
    this.setElement();
  }

  public get isOpen(): boolean {
    return this.isOpenValue;
  }

  public async load(setup: MainMapSetup): Promise<void> {
    const view = new MapView(setup.heights, setup.regions);
    this.view = view;
    this.renderer = setup.renderer;
    this.regions = setup.regions;
    this.unlock = setup.unlock;
    this.seeds = setup.seeds;
    this.icons = new MapIcons(
      this.element,
      setup.regions,
      setup.seeds,
      setup.shrines,
      setup.springs,
      setup.isVillageSeen,
    );
    this.overlay = new MapOverlay(this.routes, setup.regions, setup.cover);
    this.slate = new MapSlate(
      this.element,
      setup.unlock,
      setup.calendar,
      this.exploration,
    );
    this.syncFog();
    await view.compile(setup.renderer);
  }

  public open(at: { readonly x: number; readonly z: number }): void {
    const view = this.view;
    if (!view) return;
    if (!this.isOpenValue) {
      this.isOpenValue = true;
      this.element.hidden = false;
      window.addEventListener('keydown', this.onKey, true);
      window.addEventListener('keyup', this.onKeyUp, true);
      window.addEventListener('mousemove', this.onMove);
      window.addEventListener('mouseup', this.onRelease);
      this.lastTime = 0;
      this.resize();
      this.events.emit('opened');
    }
    view.panX = at.x * view.worldScale;
    view.panZ = at.z * view.worldScale;
    view.place();
    this.syncFog();
    this.slate?.refresh();
    this.startReveal();
  }

  public close(): void {
    if (!this.isOpenValue) return;
    this.isOpenValue = false;
    this.isDragging = false;
    this.zoomHeld = 0;
    this.noticeLeft = 0;
    this.surface.classList.remove('dragging');
    this.element.hidden = true;
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    window.removeEventListener('mousemove', this.onMove);
    window.removeEventListener('mouseup', this.onRelease);
    this.events.emit('closed');
  }

  public playWake(
    region: number,
    at: { readonly x: number; readonly z: number },
  ): void {
    if (!this.view) return;
    this.startWake(region);
    if (!this.isOpenValue) this.open(at);
    this.flyTo(region);
  }

  public playUnlock(
    region: number,
    woken: number | null,
    at: { readonly x: number; readonly z: number },
  ): void {
    if (!this.view) return;
    if (woken !== null) this.startWake(woken);
    this.pending.push(region);
    this.syncFog();
    this.isHolding = true;
    if (!this.isOpenValue) this.open(at);
    this.flyTo(region);
  }

  public update(timestamp: number, mapView: MainMapView): void {
    const view = this.view;
    if (!this.isOpenValue || !view) return;
    const delta =
      this.lastTime === 0
        ? 0
        : Math.min(MainMap.MAX_STEP, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;
    this.noticeLeft = Math.max(0, this.noticeLeft - delta);
    this.notice.classList.toggle('on', this.noticeLeft > 0);
    this.stepReveal(delta);
    this.stepWake(delta);
    this.stepTween(delta);
    this.coast(delta);
    if (this.zoomHeld !== 0) {
      this.setZoom(
        view.zoom +
          this.zoomHeld * MAIN_MAP.keyZoom * delta * MainMap.REFERENCE_FPS,
      );
    }
    this.heading = Math.atan2(mapView.forward.x, mapView.forward.z);
    const { position } = mapView;
    const hasMoved =
      view.isDirty ||
      position.x !== this.shownAt.x ||
      position.z !== this.shownAt.z ||
      this.overlayChanges !== this.shownChanges;
    if (hasMoved) this.drawOverlays(view, mapView);
    this.slate?.update(delta, mapView.hour, position, mapView.region);
    if (this.renderer) view.render(this.renderer);
  }

  public resize(): void {
    const view = this.view;
    const renderer = this.renderer;
    if (!this.isOpenValue || !view || !renderer) return;
    const dpr = Math.min(window.devicePixelRatio, MAIN_MAP.maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    view.resize(window.innerWidth, window.innerHeight, dpr);
  }

  public destroy(): void {
    this.close();
    this.markers.events.off('changed', this.onPins);
    this.icons?.destroy();
    this.view?.destroy();
    this.events.destroy();
    this.element.remove();
  }

  private setElement(): void {
    linkIcons(this.element);
    this.markers.events.on('changed', this.onPins);
    document.body.appendChild(this.element);
  }

  private setPins(layer: HTMLElement): HTMLElement[] {
    const pins: HTMLElement[] = [];
    for (let i = 0; i <= MARKERS.max; i++) {
      const pin = clonePart(this.element, 'marker', 'MainMap');
      layer.append(pin);
      pins.push(pin);
    }
    return pins;
  }

  private setListeners(): void {
    this.surface.addEventListener('mousedown', this.onPress);
    this.surface.addEventListener('wheel', this.onWheel, { passive: false });
    this.surface.addEventListener('touchstart', this.onTouchStart, {
      passive: true,
    });
    this.surface.addEventListener('touchmove', this.onTouchMove, {
      passive: false,
    });
    this.surface.addEventListener('touchend', this.onTouchEnd);
    this.element.addEventListener('click', this.onClick);
  }

  private drawOverlays(view: MapView, mapView: MainMapView): void {
    const { position } = mapView;
    this.shownAt.x = position.x;
    this.shownAt.z = position.z;
    this.shownChanges = this.overlayChanges;
    const uniforms = view.uniforms;
    this.icons?.update(
      view,
      uniforms.uOpen.value,
      uniforms.uWoken.value,
      this.unlock?.isComplete ? -1 : (this.unlock?.frontier ?? -1),
      this.wake?.region ?? -1,
      position,
      mapView.boat,
      mapView.horse,
      mapView.wolf,
    );
    this.placeBlueprint(view);
    this.placeArrow(view, position);
    this.placePins(view);
    this.overlay?.draw(
      view,
      uniforms.uWoken.value,
      this.markers.pins,
      this.trail,
      position,
    );
  }

  private placeBlueprint(view: MapView): void {
    const cell = view.pixelsPerUnit() * MAIN_MAP.mapSize * MAIN_MAP.gridCell;
    if (!Number.isFinite(cell) || cell < MAIN_MAP.gridMinPixels) return;
    const major = cell * MAIN_MAP.gridMajor;
    const originX = view.screenX(0);
    const originY = view.screenY(0);
    view.setBlueprint(
      cell,
      { x: MainMap.wrap(originX, cell), y: MainMap.wrap(originY, cell) },
      { x: MainMap.wrap(originX, major), y: MainMap.wrap(originY, major) },
    );
  }

  private placeArrow(
    view: MapView,
    position: { readonly x: number; readonly z: number },
  ): void {
    this.arrow.style.left = `${String(view.screenX(position.x))}px`;
    this.arrow.style.top = `${String(view.screenY(position.z))}px`;
    this.arrow.style.transform = `translate(-50%, -50%) rotate(${String((-this.heading * 180) / Math.PI)}deg)`;
  }

  private placePins(view: MapView): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const pad = MAIN_MAP.pinPad;
    const pins = this.markers.pins;
    this.pins.forEach((element, index) => {
      const pin = pins[index];
      if (!pin) {
        element.hidden = true;
        return;
      }
      const x = view.screenX(pin.x);
      const y = view.screenY(pin.z);
      const isShown =
        x > pad &&
        x < width - pad &&
        y > pad + MAIN_MAP.barPad &&
        y < height - pad - MAIN_MAP.barPad;
      element.hidden = !isShown;
      if (!isShown) return;
      element.style.left = `${String(x)}px`;
      element.style.top = `${String(y)}px`;
      setPinLook(element, pin);
    });
  }

  private syncFog(): void {
    const view = this.view;
    const unlock = this.unlock;
    if (!view || !unlock) return;
    this.regions?.setOpen(unlock.unlocked);
    const { uOpen, uWoken } = view.uniforms;
    for (let region = 0; region < uOpen.value.length; region++) {
      const isWithheld =
        this.pending.includes(region) || this.reveal?.region === region;
      uOpen.value[region] = !isWithheld && unlock.isUnlocked(region) ? 1 : 0;
      if (this.wake?.region !== region)
        uWoken.value[region] = unlock.isWoken(region) ? 1 : 0;
    }
    view.isDirty = true;
  }

  private startWake(region: number): void {
    if (!this.view) return;
    this.view.uniforms.uWoken.value[region] = 0;
    this.wake = { region, time: 0 };
  }

  private flyTo(region: number): void {
    const view = this.view;
    if (!view) return;
    const seed = this.seeds[region] ?? { x: 0, z: 0 };
    this.velocity.x = 0;
    this.velocity.z = 0;
    this.startTween(
      seed.x * view.worldScale,
      seed.z * view.worldScale,
      Math.min(MAIN_MAP.maxZoom, MAIN_MAP.cinematic.zoom),
      MAIN_MAP.cinematic.duration,
      'inOut',
    );
  }

  private startReveal(): void {
    const view = this.view;
    if (!view || this.reveal || this.isHolding) return;
    const region = this.pending.shift();
    if (region === undefined) return;
    const seed = this.seeds[region] ?? { x: 0, z: 0 };
    const uniforms = view.uniforms;
    uniforms.uRevealRegion.value = region;
    uniforms.uRevealCentre.value.set(seed.x, seed.z);
    uniforms.uRevealRadius.value = 0;
    uniforms.uRevealInk.value = 0;
    uniforms.uRevealGlow.value = 0;
    uniforms.uRevealTerrain.value = 0;
    this.reveal = { region, phase: 'ink', time: 0 };
  }

  private stepReveal(delta: number): void {
    const view = this.view;
    const reveal = this.reveal;
    if (!view) return;
    if (!reveal) {
      this.startReveal();
      return;
    }
    const uniforms = view.uniforms;
    const timing = MAIN_MAP.reveal;
    view.isDirty = true;
    switch (reveal.phase) {
      case 'ink':
        reveal.time += delta / timing.ink;
        uniforms.uRevealInk.value = Math.min(1, reveal.time);
        if (reveal.time >= 1) MainMap.nextPhase(reveal, 'sweep');
        break;
      case 'sweep': {
        reveal.time += delta / timing.sweep;
        uniforms.uRevealGlow.value = 1;
        const ease = 1 - (1 - Math.min(1, reveal.time)) ** 2;
        uniforms.uRevealRadius.value = ease * TERRAIN.width * timing.reach;
        if (reveal.time >= 1) MainMap.nextPhase(reveal, 'hold');
        break;
      }
      case 'hold':
        reveal.time += delta / timing.hold;
        if (reveal.time >= 1) MainMap.nextPhase(reveal, 'settle');
        break;
      case 'settle': {
        reveal.time += delta / timing.settle;
        const share = Math.min(1, reveal.time);
        uniforms.uRevealTerrain.value = THREE.MathUtils.smoothstep(
          share,
          0,
          timing.terrainShare,
        );
        const drain = Math.max(
          0,
          (share - timing.glowDelay) / (1 - timing.glowDelay),
        );
        uniforms.uRevealGlow.value =
          1 - THREE.MathUtils.smoothstep(drain, 0, 1);
        if (reveal.time >= 1) this.endReveal();
        break;
      }
    }
  }

  private endReveal(): void {
    const view = this.view;
    if (!view) return;
    const uniforms = view.uniforms;
    uniforms.uRevealRegion.value = -1;
    uniforms.uRevealRadius.value = 0;
    uniforms.uRevealInk.value = 0;
    uniforms.uRevealGlow.value = 0;
    uniforms.uRevealTerrain.value = 0;
    this.reveal = null;
    this.syncFog();
    this.startReveal();
  }

  private stepWake(delta: number): void {
    const view = this.view;
    const wake = this.wake;
    if (!view || !wake) return;
    wake.time = Math.min(1, wake.time + delta / MAIN_MAP.wake);
    view.uniforms.uWoken.value[wake.region] = THREE.MathUtils.smoothstep(
      wake.time,
      0,
      1,
    );
    view.isDirty = true;
    if (wake.time < 1) return;
    this.wake = null;
    this.syncFog();
  }

  private startTween(
    x: number,
    z: number,
    zoom: number,
    duration: number,
    ease: MapTween['ease'],
  ): void {
    const view = this.view;
    if (!view) return;
    this.tween = {
      fromX: view.panX,
      fromZ: view.panZ,
      fromZoom: view.zoom,
      toX: x,
      toZ: z,
      toZoom: zoom,
      time: 0,
      duration,
      ease,
    };
  }

  private stepTween(delta: number): void {
    const view = this.view;
    const tween = this.tween;
    if (!view || !tween) return;
    tween.time = Math.min(1, tween.time + delta / tween.duration);
    const t = tween.time;
    const eased =
      tween.ease === 'out'
        ? 1 - (1 - t) ** 2
        : t < 0.5
          ? 2 * t * t
          : 1 - (-2 * t + 2) ** 2 / 2;
    view.panX = THREE.MathUtils.lerp(tween.fromX, tween.toX, eased);
    view.panZ = THREE.MathUtils.lerp(tween.fromZ, tween.toZ, eased);
    view.zoom = THREE.MathUtils.lerp(tween.fromZoom, tween.toZoom, eased);
    view.place();
    if (t < 1) return;
    this.tween = null;
    if (!this.isHolding) return;
    this.isHolding = false;
    this.startReveal();
  }

  private coast(delta: number): void {
    const view = this.view;
    if (!view || this.isDragging) return;
    const { velocity } = this;
    if (
      Math.abs(velocity.x) <= MAIN_MAP.stopSpeed &&
      Math.abs(velocity.z) <= MAIN_MAP.stopSpeed
    )
      return;
    const frames = delta * MainMap.REFERENCE_FPS;
    this.panBy(velocity.x * frames, velocity.z * frames);
    const damping = MAIN_MAP.damping ** frames;
    velocity.x *= damping;
    velocity.z *= damping;
    if (Math.abs(velocity.x) < MAIN_MAP.stopSpeed) velocity.x = 0;
    if (Math.abs(velocity.z) < MAIN_MAP.stopSpeed) velocity.z = 0;
  }

  private panBy(x: number, z: number): void {
    const view = this.view;
    if (!view) return;
    const bound = MAIN_MAP.mapSize * MAIN_MAP.panBound;
    view.panX = THREE.MathUtils.clamp(view.panX + x, -bound, bound);
    view.panZ = THREE.MathUtils.clamp(view.panZ + z, -bound, bound);
    view.place();
  }

  private setZoom(zoom: number): void {
    const view = this.view;
    if (!view) return;
    view.zoom = THREE.MathUtils.clamp(zoom, MAIN_MAP.minZoom, MAIN_MAP.maxZoom);
    view.place();
  }

  private panSpeed(): number {
    const zoom = this.view?.zoom ?? MAIN_MAP.startZoom;
    return (
      (MAIN_MAP.mapSize * zoom * 2) /
      Math.min(window.innerWidth, window.innerHeight)
    );
  }

  private recentre(): void {
    const view = this.view;
    if (!view) return;
    this.velocity.x = 0;
    this.velocity.z = 0;
    this.startTween(
      this.shownAt.x * view.worldScale,
      this.shownAt.z * view.worldScale,
      view.zoom,
      MAIN_MAP.recentre,
      'out',
    );
  }

  private stopMotion(): void {
    this.tween = null;
    this.velocity.x = 0;
    this.velocity.z = 0;
  }

  private dragBy(x: number, y: number): void {
    const speed = this.panSpeed();
    const deltaX = x * speed;
    const deltaZ = y * speed;
    this.velocity.x = deltaX;
    this.velocity.z = deltaZ;
    this.panBy(deltaX, deltaZ);
  }

  private readonly onPins = (): void => {
    this.overlayChanges++;
  };

  private readonly onPress = (event: MouseEvent): void => {
    this.isDragging = true;
    this.pressed.x = event.clientX;
    this.pressed.y = event.clientY;
    this.last.x = event.clientX;
    this.last.y = event.clientY;
    this.surface.classList.add('dragging');
    this.stopMotion();
  };

  private readonly onMove = (event: MouseEvent): void => {
    const isOverButton =
      event.target instanceof Element &&
      event.target.closest('.main-map-action') !== null;
    this.slate?.moveCursor(event.clientX, event.clientY, isOverButton);
    if (!this.isDragging) return;
    this.dragBy(event.clientX - this.last.x, event.clientY - this.last.y);
    this.last.x = event.clientX;
    this.last.y = event.clientY;
  };

  private readonly onRelease = (event: MouseEvent): void => {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.surface.classList.remove('dragging');
    const moved = Math.hypot(
      event.clientX - this.pressed.x,
      event.clientY - this.pressed.y,
    );
    const view = this.view;
    if (moved < MAIN_MAP.clickSlop && view) {
      const isDone = this.markers.toggleAt(
        view.worldX(event.clientX),
        view.worldZ(event.clientY),
      );
      this.noticeLeft = isDone ? 0 : MARKERS.fullHold;
    }
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.setZoom((this.view?.zoom ?? 0) + event.deltaY * MAIN_MAP.wheelZoom);
  };

  private readonly onTouchStart = (event: TouchEvent): void => {
    const [first, second] = Array.from(event.touches);
    if (first && !second) {
      this.isDragging = true;
      this.last.x = first.clientX;
      this.last.y = first.clientY;
      this.stopMotion();
    } else if (first && second) {
      this.pinch = Math.hypot(
        first.clientX - second.clientX,
        first.clientY - second.clientY,
      );
    }
  };

  private readonly onTouchMove = (event: TouchEvent): void => {
    event.preventDefault();
    const [first, second] = Array.from(event.touches);
    if (first && !second && this.isDragging) {
      this.dragBy(first.clientX - this.last.x, first.clientY - this.last.y);
      this.last.x = first.clientX;
      this.last.y = first.clientY;
    } else if (first && second && this.pinch > 0) {
      const distance = Math.hypot(
        first.clientX - second.clientX,
        first.clientY - second.clientY,
      );
      this.setZoom((this.view?.zoom ?? 0) * (this.pinch / distance));
      this.pinch = distance;
    }
  };

  private readonly onTouchEnd = (): void => {
    this.isDragging = false;
    this.pinch = 0;
  };

  private readonly onClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLElement>('[data-act], [data-jump]');
    if (!button) return;
    event.stopPropagation();
    const { act, jump } = button.dataset;
    if (act === 'recentre') this.recentre();
    else if (act === 'clear') this.markers.clear();
    else if (act === 'trail') this.toggleTrail();
    else if (jump === 'system' || jump === 'inventory') this.jumpTo(jump);
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const { code } = event;
    if (MainMap.ZOOM_IN_KEYS.includes(code)) this.zoomHeld = -1;
    else if (MainMap.ZOOM_OUT_KEYS.includes(code)) this.zoomHeld = 1;
    if (event.repeat) return;
    if (code === 'Escape' || code === 'KeyM') this.close();
    else if (code === 'KeyR') this.recentre();
    else if (code === 'KeyC') this.markers.clear();
    else if (code === 'KeyH') this.toggleTrail();
    else if (code === 'KeyQ') this.jumpTo('system');
    else if (code === 'KeyE') this.jumpTo('inventory');
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (
      MainMap.ZOOM_IN_KEYS.includes(event.code) ||
      MainMap.ZOOM_OUT_KEYS.includes(event.code)
    )
      this.zoomHeld = 0;
  };

  private toggleTrail(): void {
    this.trailButton.classList.toggle('off', !this.trail.toggle());
    this.overlayChanges++;
  }

  private jumpTo(target: MapJump): void {
    this.close();
    this.events.emit('jump', target);
  }

  private static nextPhase(reveal: MapReveal, phase: MapReveal['phase']): void {
    reveal.phase = phase;
    reveal.time = 0;
  }

  private static wrap(value: number, spacing: number): number {
    return ((value % spacing) + spacing) % spacing;
  }
}
