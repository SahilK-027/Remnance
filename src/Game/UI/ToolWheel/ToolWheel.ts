import './toolWheel.scss';
import { KEY_BINDINGS } from '../../../Config/input';
import { TOOL_WHEEL } from '../../../Config/toolWheel';
import type {
  ToolWheelEvents,
  WheelItem,
  WheelItemId,
  WheelItemView,
  WheelViews,
} from '../../../Types/toolWheel';
import EventEmitter from '../../Core/EventEmitter';
import { iconHref } from '../../Utils/icons';
import { keyLabel } from '../../Utils/keyLabel';
import {
  elementFromTemplate,
  svgElement,
  templatePart,
} from '../../Utils/template';
import template from './toolWheel.html?raw';

export default class ToolWheel {
  private static readonly SLICE = (Math.PI * 2) / TOOL_WHEEL.items.length;
  private static readonly STEP_KEYS: Readonly<Record<string, number>> = {
    KeyA: -1,
    ArrowLeft: -1,
    KeyD: 1,
    ArrowRight: 1,
  };
  private static readonly USE_KEYS: readonly string[] = [
    'Enter',
    'NumpadEnter',
    'Space',
    'KeyE',
  ];

  private readonly element: HTMLElement;
  private readonly dial: HTMLElement;
  private readonly name: HTMLElement;
  private readonly note: HTMLElement;
  private readonly key: HTMLElement;
  private readonly pointer: HTMLElement;
  private readonly slices: SVGGElement[];
  private views: WheelViews | null; // null while closed
  private selected: number;

  public readonly events: EventEmitter<ToolWheelEvents>;

  public constructor() {
    this.element = elementFromTemplate(template, 'ToolWheel');
    this.dial = this.part('.tool-wheel-dial');
    this.name = this.part('.tool-wheel-name');
    this.note = this.part('.tool-wheel-note');
    this.key = this.part('.tool-wheel-key');
    this.pointer = this.part('.tool-wheel-pointer');
    this.part('.tool-wheel-close').textContent = keyLabel(
      KEY_BINDINGS.toolWheel[0],
    );
    this.slices = TOOL_WHEEL.items.map((item, index) =>
      ToolWheel.slice(item, index),
    );
    templatePart(
      this.element,
      '.tool-wheel-slices',
      SVGSVGElement,
      'ToolWheel',
    ).append(...this.slices);
    this.views = null;
    this.selected = 0;
    this.events = new EventEmitter();
    this.setListeners();
    document.body.appendChild(this.element);
  }

  public get isOpen(): boolean {
    return this.views !== null;
  }

  public show(views: WheelViews): void {
    if (this.views) return;
    this.views = views;
    TOOL_WHEEL.items.forEach(({ id, art }, index) => {
      const { isUnlocked, isUsable, isActive } = views[id];
      const slice = this.slices[index];
      slice?.classList.toggle('locked', !isUnlocked);
      slice?.classList.toggle('resting', isUnlocked && !isUsable);
      slice?.classList.toggle('active', isActive);
      slice
        ?.querySelector('.tool-wheel-icon')
        ?.setAttribute('href', iconHref(views[id].art ?? art));
    });
    this.draw();
    this.element.classList.add('open');
    this.events.emit('opened');
  }

  public hide(): void {
    if (!this.views) return;
    this.views = null;
    this.element.classList.remove('open');
    this.events.emit('closed');
  }

  public setDot(id: WheelItemId, isOn: boolean): void {
    const index = TOOL_WHEEL.items.findIndex((item) => item.id === id);
    this.slices[index]?.classList.toggle('has-new', isOn);
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown, true);
    this.element.removeEventListener('pointermove', this.onMove);
    this.element.removeEventListener('click', this.onClick);
    this.element.removeEventListener('wheel', this.onWheel);
    this.element.removeEventListener('contextmenu', this.onContextMenu);
    this.events.destroy();
    this.element.remove();
  }

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, 'ToolWheel');
  }

  private setListeners(): void {
    window.addEventListener('keydown', this.onKeyDown, true);
    this.element.addEventListener('pointermove', this.onMove);
    this.element.addEventListener('click', this.onClick);
    this.element.addEventListener('wheel', this.onWheel, { passive: false });
    this.element.addEventListener('contextmenu', this.onContextMenu);
  }

  private select(index: number): void {
    if (index === this.selected) return;
    this.selected = index;
    this.draw();
    this.events.emit('moved');
  }

  private step(by: number): void {
    const count = TOOL_WHEEL.items.length;
    this.select((this.selected + by + count) % count);
  }

  private use(index: number): void {
    const item = TOOL_WHEEL.items[index];
    if (!item || !this.views) return;
    const { isUnlocked, isUsable } = this.views[item.id];
    if (!isUnlocked || !isUsable) {
      this.select(index);
      this.shake(index);
      this.events.emit('denied');
      return;
    }
    this.selected = index;
    this.hide();
    this.events.emit('picked', item.id);
  }

  private shake(index: number): void {
    this.slices[index]?.querySelector('.tool-wheel-face')?.animate(
      [0, -2.5, 2.5, -1.5, 0].map((x) => ({
        transform: `translateX(${String(x)}px)`,
      })),
      { duration: 260 },
    );
  }

  private draw(): void {
    const item = TOOL_WHEEL.items[this.selected];
    if (!item || !this.views) return;
    this.slices.forEach((slice, index) => {
      slice.classList.toggle('selected', index === this.selected);
    });
    this.name.textContent = this.views[item.id].label ?? item.label;
    this.key.textContent = keyLabel(KEY_BINDINGS[item.action][0]);
    this.key.hidden = !this.views[item.id].isUnlocked;
    this.pointer.style.rotate = `${String(this.selected * ToolWheel.SLICE)}rad`;
    this.note.textContent = ToolWheel.noteOf(item, this.views[item.id]);
  }

  private indexAt(event: MouseEvent): number | null {
    const box = this.dial.getBoundingClientRect();
    const x = event.clientX - (box.left + box.width / 2);
    const y = event.clientY - (box.top + box.height / 2);
    if (Math.hypot(x, y) < (box.width / 200) * TOOL_WHEEL.innerRadius)
      return null;
    const turn = Math.atan2(x, -y) + Math.PI * 2;
    return Math.round(turn / ToolWheel.SLICE) % TOOL_WHEEL.items.length;
  }

  private readonly onMove = (event: PointerEvent): void => {
    const index = this.indexAt(event);
    if (this.views && index !== null) this.select(index);
  };

  private readonly onClick = (event: MouseEvent): void => {
    const index = this.indexAt(event);
    if (index === null) this.hide();
    else this.use(index);
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (this.views && event.deltaY) this.step(Math.sign(event.deltaY));
  };

  private readonly onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
    this.hide();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!this.views || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const step = ToolWheel.STEP_KEYS[event.code];
    if (step !== undefined) {
      this.step(step);
      return;
    }
    if (event.repeat) return;
    if (
      ToolWheel.isBound('toolWheel', event.code) ||
      ToolWheel.isBound('menu', event.code)
    ) {
      this.hide();
      return;
    }
    if (ToolWheel.USE_KEYS.includes(event.code)) {
      this.use(this.selected);
      return;
    }
    const index = TOOL_WHEEL.items.findIndex((item) =>
      ToolWheel.isBound(item.action, event.code),
    );
    if (index >= 0) this.use(index);
  };

  private static isBound(
    action: keyof typeof KEY_BINDINGS,
    code: string,
  ): boolean {
    return (KEY_BINDINGS[action] as readonly string[]).includes(code);
  }

  private static noteOf(item: WheelItem, view: WheelItemView): string {
    if (!view.isUnlocked) return item.lockedNote ?? TOOL_WHEEL.lockedNote;
    if (view.isUsable) return view.isActive ? item.stop : item.use;
    return view.isWaiting ? TOOL_WHEEL.waitNote : TOOL_WHEEL.busyNote;
  }

  private static slice(item: WheelItem, index: number): SVGGElement {
    const { innerRadius, outerRadius, iconSize, lift } = TOOL_WHEEL;
    const angle = index * ToolWheel.SLICE;
    const x = Math.sin(angle);
    const y = -Math.cos(angle);
    const middle = (innerRadius + outerRadius) / 2;
    const group = svgElement('g', { class: 'tool-wheel-slice' });
    group.style.color = item.color;
    group.style.setProperty('--out-x', `${(x * lift).toFixed(2)}px`);
    group.style.setProperty('--out-y', `${(y * lift).toFixed(2)}px`);
    const spot = svgElement('g', {
      transform: `translate(${(x * middle).toFixed(2)} ${(y * middle).toFixed(2)})`,
    });
    const face = svgElement('g', { class: 'tool-wheel-face' });
    const half = iconSize / 2;
    face.append(
      svgElement('use', {
        class: 'tool-wheel-icon',
        href: iconHref(item.art),
        x: -half,
        y: -half,
        width: iconSize,
        height: iconSize,
      }),
      svgElement('circle', {
        class: 'tool-wheel-lock',
        cx: half - 2,
        cy: half - 3,
        r: 8,
      }),
      svgElement('use', {
        class: 'tool-wheel-lock',
        href: iconHref('lock'),
        x: half - 7.5,
        y: half - 8.7,
        width: 11,
        height: 11,
      }),
      svgElement('circle', {
        class: 'tool-wheel-dot',
        cx: half,
        cy: 2 - half,
        r: 3,
      }),
    );
    spot.append(face);
    group.append(
      svgElement('path', {
        class: 'tool-wheel-plate',
        d: ToolWheel.arc(angle),
      }),
      spot,
    );
    return group;
  }

  private static arc(angle: number): string {
    const { innerRadius, outerRadius, gap } = TOOL_WHEEL;
    const point = (radius: number, side: number): string => {
      const at = angle + side * (ToolWheel.SLICE / 2 - gap / 2 / radius);
      return `${(Math.sin(at) * radius).toFixed(2)} ${(-Math.cos(at) * radius).toFixed(2)}`;
    };
    const outer = String(outerRadius);
    const inner = String(innerRadius);
    return `M${point(outerRadius, -1)}A${outer} ${outer} 0 0 1 ${point(outerRadius, 1)}L${point(innerRadius, 1)}A${inner} ${inner} 0 0 0 ${point(innerRadius, -1)}Z`;
  }
}
