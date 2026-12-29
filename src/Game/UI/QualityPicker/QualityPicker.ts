import './qualityPicker.scss';
import { QUALITY_OPTIONS, QUALITY_PICKER } from '../../../Config/quality';
import type {
  QualityOption,
  QualityPickerEvents,
  QualityTier,
} from '../../../Types/quality';
import EventEmitter from '../../Core/EventEmitter';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import PaintedLake from './PaintedLake';
import template from './qualityPicker.html?raw';

export default class QualityPicker {
  private static readonly LEFT_KEYS = ['ArrowLeft', 'KeyA'];
  private static readonly RIGHT_KEYS = ['ArrowRight', 'KeyD'];

  private readonly element: HTMLElement;
  private readonly row: HTMLElement;
  private readonly note: HTMLElement;
  private readonly lake: PaintedLake;
  private readonly options: readonly QualityOption[];
  private selected: number;
  private isOpen: boolean;

  public readonly events: EventEmitter<QualityPickerEvents>;

  public constructor(recommended: QualityTier) {
    this.element = elementFromTemplate(template, 'QualityPicker');
    this.row = this.part('.quality-picker-row');
    this.note = this.part('.quality-picker-note');
    this.lake = new PaintedLake(
      templatePart(
        this.element,
        '.quality-picker-art',
        SVGSVGElement,
        'QualityPicker',
      ),
    );
    const offersUltra = (
      QUALITY_PICKER.ultraFrom as readonly QualityTier[]
    ).includes(recommended);
    this.options = QUALITY_OPTIONS.filter(
      (option) => option.tier !== 'ultra' || offersUltra,
    );
    this.selected = Math.max(
      0,
      this.options.findIndex((option) => option.tier === recommended),
    );
    this.isOpen = true;
    this.events = new EventEmitter();
    this.setOptions(recommended);
    this.setListeners();
    document.body.appendChild(this.element);
    this.lake.show().catch(console.error);
    document.body.classList.add('title-open');
    this.select(this.selected);
    requestAnimationFrame(() => {
      this.element.classList.add('open');
    });
  }

  public destroy(): void {
    this.lake.destroy();
    window.removeEventListener('keydown', this.onKey, true);
    this.events.destroy();
    this.element.remove();
  }

  private part(selector: string): HTMLElement {
    const element = this.element.querySelector(selector);
    if (!(element instanceof HTMLElement)) {
      throw new Error(`QualityPicker template has no ${selector}`);
    }
    return element;
  }

  private setOptions(recommended: QualityTier): void {
    this.row.classList.toggle('four', this.options.length > 3);
    this.row.replaceChildren(
      ...this.options.map((option, index) => {
        const element = document.createElement('div');
        element.className = 'quality-picker-option';
        element.dataset.option = String(index);
        const label = document.createElement('b');
        label.textContent = option.label;
        element.append(label);
        if (option.tier === recommended) {
          const tag = document.createElement('span');
          tag.className = 'quality-picker-recommended';
          tag.append(document.createElement('i'), 'recommended for you');
          element.append(tag);
        }
        return element;
      }),
    );
  }

  private setListeners(): void {
    this.element.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
    });
    this.row.addEventListener('click', (event) => {
      const index = QualityPicker.optionAt(event);
      if (index !== null) this.confirm(index);
    });
    this.row.addEventListener('mousemove', (event) => {
      const index = QualityPicker.optionAt(event);
      if (index !== null && index !== this.selected) this.select(index);
    });
    window.addEventListener('keydown', this.onKey, true);
  }

  private select(index: number): void {
    this.selected = Math.max(0, Math.min(this.options.length - 1, index));
    for (const [i, element] of [...this.row.children].entries()) {
      element.classList.toggle('selected', i === this.selected);
    }
    this.note.textContent = this.options[this.selected]?.note ?? '';
  }

  private confirm(index: number): void {
    const option = this.options[index];
    if (!this.isOpen || !option) return;
    this.isOpen = false;
    window.removeEventListener('keydown', this.onKey, true);
    this.element.classList.remove('open');
    this.events.emit('chosen', option.tier);
    window.setTimeout(() => {
      this.destroy();
    }, QUALITY_PICKER.fade * 1000);
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (QualityPicker.LEFT_KEYS.includes(event.code))
      this.select(this.selected - 1);
    else if (QualityPicker.RIGHT_KEYS.includes(event.code))
      this.select(this.selected + 1);
    else if (event.code === 'Enter' || event.code === 'Space')
      this.confirm(this.selected);
  };

  private static optionAt(event: MouseEvent): number | null {
    if (!(event.target instanceof Element)) return null;
    const value =
      event.target.closest<HTMLElement>('[data-option]')?.dataset.option;
    return value === undefined ? null : Number(value);
  }
}
