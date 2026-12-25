import './staminaWheel.scss';
import * as THREE from 'three';
import { STAMINA_WHEEL } from '../../../Config/hud';
import { PLAYER } from '../../../Config/player';
import { elementFromTemplate } from '../../Utils/template';
import template from './staminaWheel.html?raw';

export default class StaminaWheel {
  private static readonly FULL = 0.999;
  private static readonly HUE_FRESH = 52;
  private static readonly HUE_SPENT = 4;

  private readonly element: HTMLElement;
  private readonly staysInView: boolean;
  private readonly left: SVGElement;
  private readonly slice: SVGElement;
  private readonly cut: SVGElement;
  private readonly point: THREE.Vector3;
  private readonly screen: THREE.Vector2;
  private isShown: boolean;
  private state: '' | 'low' | 'locked';
  private wasLocked: boolean;
  private previous: number;
  private sliceTop: number | null; // fraction when the live slice opened
  private sliceAge: number;
  private sliceLife: number;
  private cutTop: number;
  private cutLeft: number;
  private shown: number; // the green arc, eases down after a big cost
  private burstTop: number | null; // end of the lost part while a big cost drains away
  private burstAge: number;

  public constructor(
    attach: (element: HTMLElement) => void,
    staysInView: boolean,
  ) {
    this.staysInView = staysInView;
    this.element = elementFromTemplate(template, 'StaminaWheel');
    const left = this.element.querySelector('.stamina-wheel-left');
    const slice = this.element.querySelector('.stamina-wheel-slice');
    const cut = this.element.querySelector('.stamina-wheel-cut');
    if (
      !(left instanceof SVGElement) ||
      !(slice instanceof SVGElement) ||
      !(cut instanceof SVGElement)
    ) {
      throw new Error('StaminaWheel template is missing parts');
    }
    this.left = left;
    this.slice = slice;
    this.cut = cut;
    this.point = new THREE.Vector3();
    this.screen = new THREE.Vector2();
    this.isShown = false;
    this.state = '';
    this.wasLocked = false;
    this.previous = 1;
    this.sliceTop = null;
    this.sliceAge = 0;
    this.sliceLife = 0;
    this.cutTop = 0;
    this.cutLeft = 0;
    this.shown = 1;
    this.burstTop = null;
    this.burstAge = 0;
    attach(this.element);
  }

  public update(
    fraction: number,
    isLocked: boolean,
    feet: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
    isSteady: boolean,
  ): void {
    this.element.classList.toggle('steady', isSteady);
    if (this.wasLocked && !isLocked) this.flashRefilled();
    this.wasLocked = isLocked;
    const isWanted = fraction < StaminaWheel.FULL || isLocked;
    this.setShown(isWanted && this.follow(feet, camera, delta));
    this.stepBurst(fraction, delta);
    this.stepSlices(fraction, isLocked, delta);
    StaminaWheel.fill(this.left, this.shown);
    StaminaWheel.fill(this.slice, this.burstTop ?? this.sliceTop ?? 0);
    StaminaWheel.fill(this.cut, this.cutLeft > 0 ? this.cutTop : 0);
    this.cut.style.opacity = String(this.cutLeft / STAMINA_WHEEL.cutFade);
    const isDraining = this.shown > fraction;
    this.setState(
      isLocked && !isDraining
        ? 'locked'
        : this.shown < STAMINA_WHEEL.critical
          ? 'low'
          : '',
    );
  }

  public destroy(): void {
    this.element.remove();
  }

  private stepBurst(fraction: number, delta: number): void {
    const { burst } = STAMINA_WHEEL;
    if (!this.isShown) {
      this.shown = fraction;
      this.burstTop = null;
      return;
    }
    if (this.previous - fraction >= burst.least) {
      this.burstTop = Math.max(this.burstTop ?? 0, this.previous, this.shown);
      this.burstAge = 0;
    }
    if (this.burstTop === null) {
      this.shown = fraction;
      return;
    }
    this.burstAge += delta;
    this.shown = StaminaWheel.drain(this.shown, fraction, delta);
    if (this.burstAge >= burst.hold)
      this.burstTop = StaminaWheel.drain(this.burstTop, this.shown, delta);
    this.setHeat(Math.min(1, this.burstAge / burst.hold));
    if (this.burstTop <= this.shown) this.burstTop = null;
  }

  private stepSlices(fraction: number, isLocked: boolean, delta: number): void {
    const isSpending = fraction < this.previous - 1e-6;
    const before = this.previous;
    this.previous = fraction;
    this.cutLeft = Math.max(0, this.cutLeft - delta);
    if (isLocked || this.burstTop !== null) {
      this.sliceTop = null;
      return;
    }
    if (isSpending && this.sliceTop === null) {
      this.sliceTop = before;
      this.sliceAge = 0;
      this.sliceLife = THREE.MathUtils.randFloat(...STAMINA_WHEEL.sliceLife);
    }
    if (this.sliceTop === null) return;
    if (fraction > this.sliceTop) {
      this.sliceTop = null;
      return;
    }
    this.sliceAge += delta;
    if (this.sliceAge >= this.sliceLife) {
      this.cutTop = this.sliceTop;
      this.cutLeft = STAMINA_WHEEL.cutFade;
      this.sliceTop = null;
      return;
    }
    this.setHeat(this.sliceAge / this.sliceLife);
  }

  private setHeat(heat: number): void {
    const hue = THREE.MathUtils.lerp(
      StaminaWheel.HUE_FRESH,
      StaminaWheel.HUE_SPENT,
      heat,
    );
    const light = THREE.MathUtils.lerp(58, 52, heat);
    this.element.style.setProperty(
      '--heat',
      `hsl(${hue.toFixed(0)} 100% ${light.toFixed(0)}%)`,
    );
  }

  private follow(
    feet: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
  ): boolean {
    const chest = PLAYER.height * STAMINA_WHEEL.chest;
    const projected = this.point
      .set(feet.x, feet.y + chest, feet.z)
      .project(camera);
    const isAhead = Math.abs(projected.z) <= 1;
    if (this.staysInView) {
      const { reach } = STAMINA_WHEEL;
      projected.x = isAhead
        ? THREE.MathUtils.clamp(projected.x, -reach, reach)
        : 0;
      projected.y = isAhead
        ? THREE.MathUtils.clamp(projected.y, -reach, reach)
        : 0;
    } else if (
      !isAhead ||
      Math.abs(projected.x) > 1 ||
      Math.abs(projected.y) > 1
    )
      return false;
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
    if (this.isShown) {
      const ease = 1 - Math.exp(-STAMINA_WHEEL.follow * delta);
      this.screen.x += (x - this.screen.x) * ease;
      this.screen.y += (y - this.screen.y) * ease;
    } else {
      this.screen.set(x, y);
    }
    this.element.style.setProperty(
      '--x',
      `${Math.round(this.screen.x).toFixed(0)}px`,
    );
    this.element.style.setProperty(
      '--y',
      `${Math.round(this.screen.y).toFixed(0)}px`,
    );
    return true;
  }

  private setShown(isShown: boolean): void {
    if (isShown === this.isShown) return;
    this.isShown = isShown;
    this.element.classList.toggle('visible', isShown);
  }

  private setState(state: '' | 'low' | 'locked'): void {
    if (state === this.state) return;
    if (this.state) this.element.classList.remove(this.state);
    this.state = state;
    if (state) this.element.classList.add(state);
  }

  private flashRefilled(): void {
    this.element.classList.remove('refilled');
    requestAnimationFrame(() => {
      this.element.classList.add('refilled');
    });
  }

  private static drain(from: number, to: number, delta: number): number {
    if (from <= to) return to;
    const { ease, slowest } = STAMINA_WHEEL.burst;
    const speed = Math.max(slowest, (from - to) * ease);
    return Math.max(to, from - speed * delta);
  }

  private static fill(arc: SVGElement, fraction: number): void {
    arc.style.strokeDashoffset = String(
      100 * (1 - THREE.MathUtils.clamp(fraction, 0, 1)),
    );
  }
}
