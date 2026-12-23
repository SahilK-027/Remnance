import './scopeView.scss';
import * as THREE from 'three';
import { KEY_BINDINGS } from '../../../Config/input';
import { MARKERS } from '../../../Config/mainMap';
import { SCOPE } from '../../../Config/scope';
import type { MarkerPin } from '../../../Types/mainMap';
import type Scope from '../../Systems/Scope/Scope';
import { cssHex } from '../../Utils/cssColor';
import { keyLabel } from '../../Utils/keyLabel';
import { pinColors } from '../../Utils/pinLook';
import {
  cloneSvgPart,
  elementFromTemplate,
  templatePart,
} from '../../Utils/template';
import ScopeFrame from './ScopeFrame';
import template from './scopeView.html?raw';

export default class ScopeView {
  private static readonly DEGREE = 3;
  private static readonly STOCK_GAP = 48;

  private readonly element: HTMLElement;
  private readonly pinLayer: SVGGElement;
  private readonly stock: readonly SVGGElement[];
  private readonly markLabel: HTMLElement;
  private readonly lookLabel: HTMLElement;
  private readonly zoomLabel: SVGTextElement;
  private readonly rangeLabel: SVGTextElement;
  private readonly bars: readonly Element[];
  private readonly tape: SVGGElement;
  private readonly ahead: THREE.Vector3;
  private readonly pins: SVGGElement[];
  private readonly spot: THREE.Vector3;
  private readonly frame: ScopeFrame;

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
    this.frame = new ScopeFrame(this.part('.scope-frame', SVGGElement));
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
    delta: number,
  ): void {
    this.element.hidden = !scope.isViewing;
    if (!scope.isViewing) {
      this.frame.hide();
      return;
    }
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
      innerWidth / SCOPE.lens.width,
      innerHeight / SCOPE.lens.height,
    );
    this.frame.update(scope.spotter.subject, camera, scale, delta);
    this.pins.forEach((element, index) => {
      const pin = pins[index];
      const spot = pin ? scope.pinSpot(pin, this.spot).project(camera) : null;
      const isAhead = spot !== null && spot.z < 1;
      element.style.display = isAhead ? '' : 'none';
      if (!pin || !isAhead) return;
      const x = SCOPE.lens.width / 2 + (spot.x * innerWidth) / 2 / scale;
      const y = SCOPE.lens.height / 2 - (spot.y * innerHeight) / 2 / scale;
      element.style.color = cssHex(pinColors(pin).color);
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
