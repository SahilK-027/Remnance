import './scopeView.scss';
import * as THREE from 'three';
import { KEY_BINDINGS } from '../../../Config/input';
import { MARKERS } from '../../../Config/mainMap';
import type { MarkerPin } from '../../../Types/mainMap';
import type Scope from '../../Systems/Scope/Scope';
import { cssHex } from '../../Utils/cssColor';
import { keyLabel } from '../../Utils/keyLabel';
import {
  cloneSvgPart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import template from './scopeView.html?raw';

export default class ScopeView {
  private static readonly WIDTH = 1536; // drawing units, the lens viewBox
  private static readonly HEIGHT = 864; // drawing units
  private static readonly DEGREE = 3; // drawing units on the compass strip
  private static readonly STOCK_GAP = 48; // drawing units between the pins left to place

  private readonly element: HTMLElement;
  private readonly pinLayer: SVGGElement;
  private readonly stock: readonly SVGGElement[]; // one per colour, dim once placed
  private readonly markLabel: HTMLElement;
  private readonly lookLabel: HTMLElement;
  private readonly zoomLabel: SVGTextElement;
  private readonly rangeLabel: SVGTextElement;
  private readonly bars: readonly Element[]; // zoom bars, lit up to the one in use
  private readonly tape: SVGGElement;
  private readonly ahead: THREE.Vector3;
  private readonly pins: SVGGElement[];
  private readonly spot: THREE.Vector3;

  public constructor() {
    this.element = elementFromTemplate(template, 'ScopeView');
    this.pinLayer = this.part('.scope-pins', SVGGElement);
    this.markLabel = this.part('.scope-mark', HTMLElement);
    this.lookLabel = this.part('.scope-look', HTMLElement);
    this.zoomLabel = this.part('.scope-zoom', SVGTextElement);
    this.rangeLabel = this.part('.scope-range', SVGTextElement);
    this.bars = [...this.part('.scope-bars', SVGGElement).children];
    this.tape = this.part('.scope-tape', SVGGElement);
    this.ahead = new THREE.Vector3();
    this.pins = [];
    this.spot = new THREE.Vector3();
    this.stock = this.createStock();
    this.part('[data-key="quit"]', HTMLElement).textContent = keyLabel(
      KEY_BINDINGS.scope[0],
    );
    this.part('[data-key="heat"]', HTMLElement).textContent = keyLabel(
      KEY_BINDINGS.heatView[0],
    );
    document.body.appendChild(this.element);
  }

  public update(
    scope: Scope,
    pins: readonly MarkerPin[],
    camera: THREE.Camera,
  ): void {
    this.element.hidden = !scope.isViewing;
    if (!scope.isViewing) return;
    this.element.classList.toggle('heat', scope.isHeatOn);
    const isOnMarker = scope.pinInSight(camera) !== null;
    this.element.classList.toggle('on-marker', isOnMarker);
    ScopeView.write(
      this.lookLabel,
      scope.isHeatOn ? 'Normal view' : 'Heat view',
    );
    ScopeView.write(this.markLabel, isOnMarker ? 'Take marker' : 'Pin marker');
    this.turnDials(scope, camera);
    const isPlaced = MARKERS.order.map((kind) =>
      pins.some((pin) => pin.kind === kind),
    );
    const next = isPlaced.indexOf(false);
    this.stock.forEach((pin, index) => {
      pin.classList.toggle('placed', isPlaced[index]);
      pin.classList.toggle('next', index === next);
    });
    while (this.pins.length < pins.length)
      this.pins.push(this.createPin(this.pinLayer));
    const { innerWidth, innerHeight } = window;
    const scale = Math.min(
      innerWidth / ScopeView.WIDTH,
      innerHeight / ScopeView.HEIGHT,
    );
    this.pins.forEach((element, index) => {
      const pin = pins[index];
      const spot = pin ? scope.pinSpot(pin, this.spot).project(camera) : null;
      const isAhead = spot !== null && spot.z < 1;
      element.style.display = isAhead ? '' : 'none';
      if (!pin || !isAhead) return;
      const x = ScopeView.WIDTH / 2 + (spot.x * innerWidth) / 2 / scale;
      const y = ScopeView.HEIGHT / 2 - (spot.y * innerHeight) / 2 / scale;
      element.style.color = cssHex(MARKERS.looks[pin.kind].color);
      element.setAttribute(
        'transform',
        `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
      );
    });
  }

  public destroy(): void {
    this.element.remove();
  }

  private turnDials(scope: Scope, camera: THREE.Camera): void {
    const { zoom, zoomBar, distance } = scope;
    ScopeView.write(this.zoomLabel, `${zoom.toFixed(1)}×`);
    ScopeView.write(
      this.rangeLabel,
      distance === null ? '' : `${String(Math.round(distance))} m`,
    );
    this.bars.forEach((bar, index) => {
      bar.classList.toggle('on', index < zoomBar);
    });
    camera.getWorldDirection(this.ahead);
    const bearing = THREE.MathUtils.euclideanModulo(
      -THREE.MathUtils.radToDeg(Math.atan2(this.ahead.x, this.ahead.z)),
      360,
    );
    this.tape.setAttribute(
      'transform',
      `translate(${(-bearing * ScopeView.DEGREE).toFixed(1)} 0)`,
    );
  }

  private createStock(): SVGGElement[] {
    const row = this.part('.scope-stock', SVGGElement);
    return MARKERS.order.map((kind, index) => {
      const pin = this.createPin(row);
      const x = (index - (MARKERS.order.length - 1) / 2) * ScopeView.STOCK_GAP;
      pin.style.color = cssHex(MARKERS.looks[kind].color);
      pin.setAttribute('transform', `translate(${String(x)} 0)`);
      return pin;
    });
  }

  private createPin(parent: SVGGElement): SVGGElement {
    const pin = templatePart(
      cloneSvgPart(this.element, 'pin', 'ScopeView'),
      '.scope-pin',
      SVGGElement,
      'ScopeView',
    );
    parent.append(pin);
    return pin;
  }

  private part<Kind extends Element>(
    selector: string,
    kind: abstract new () => Kind,
  ): Kind {
    return templatePart(this.element, selector, kind, 'ScopeView');
  }

  private static write(label: Element, text: string): void {
    if (label.textContent !== text) label.textContent = text;
  }
}
