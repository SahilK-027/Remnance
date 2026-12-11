import {
  FOLIAGE_REACHES,
  QUALITY_AUTO,
  QUALITY_MACHINE,
  QUALITY_TIER_ORDER,
  QUALITY_TIERS,
} from '../../Config/quality';
import type {
  FoliageChoice,
  FoliageReach,
  FoliageReachConfig,
  QualityChoice,
  QualityEvents,
  QualityTier,
  QualityTierConfig,
} from '../../Types/quality';
import type { QualitySave } from '../../Types/save';
import { gpuTier } from '../Utils/gpuTier';
import EventEmitter from './EventEmitter';

export default class Quality {
  private readonly gpuName: string;
  private readonly guessTier: QualityTier; // from the GPU name and machine size
  private choiceValue: QualityChoice;
  private foliageChoiceValue: FoliageChoice;
  private measuredTier: QualityTier | null; // where Auto settled in play, beats the guess
  private tierValue: QualityTier;
  private watching: boolean;
  private windowStart: number; // ms, 0 while no window runs
  private windowFrames: number;
  private calmWindows: number;
  private settling: boolean; // the window after a tier change is skipped
  private lastFpsValue: number; // fps of the last finished window

  public readonly events: EventEmitter<QualityEvents>;

  public constructor(gl: WebGLRenderingContext, saved: QualitySave) {
    this.gpuName = Quality.readGpuName(gl);
    this.guessTier = Quality.guess(this.gpuName);
    this.choiceValue = Quality.isChoice(saved.quality) ? saved.quality : 'auto';
    this.foliageChoiceValue = Quality.isFoliageChoice(saved.foliage)
      ? saved.foliage
      : 'auto';
    this.measuredTier = Quality.isTier(saved.measuredQuality)
      ? saved.measuredQuality
      : null;
    this.tierValue = this.pickTier();
    this.watching = false;
    this.windowStart = 0;
    this.windowFrames = 0;
    this.calmWindows = 0;
    this.settling = false;
    this.lastFpsValue = 0;
    this.events = new EventEmitter();

    if (this.choiceValue === 'auto') this.startWatch();
  }

  public get gpu(): string {
    return this.gpuName;
  }

  public get guess(): QualityTier {
    return this.guessTier;
  }

  public get measured(): string {
    return this.measuredTier ?? '-';
  }

  public get tier(): QualityTier {
    return this.tierValue;
  }

  public get tierConfig(): QualityTierConfig {
    return QUALITY_TIERS[this.tierValue];
  }

  public get foliageReach(): FoliageReach {
    return this.foliageChoiceValue === 'auto'
      ? QUALITY_TIERS[this.tierValue].foliage
      : this.foliageChoiceValue;
  }

  public get foliage(): FoliageReachConfig {
    return FOLIAGE_REACHES[this.foliageReach];
  }

  public get isWatching(): boolean {
    return this.watching;
  }

  public get lastFps(): number {
    return this.lastFpsValue;
  }

  public get choice(): QualityChoice {
    return this.choiceValue;
  }

  public set choice(choice: QualityChoice) {
    this.choiceValue = choice;
    if (choice === 'auto') this.startWatch();
    else this.watching = false;
    this.tierValue = this.pickTier();
    this.events.emit('changed');
    this.events.emit('chosen', choice);
  }

  public get foliageChoice(): FoliageChoice {
    return this.foliageChoiceValue;
  }

  public set foliageChoice(choice: FoliageChoice) {
    this.foliageChoiceValue = choice;
    this.events.emit('changed');
  }

  public get snapshot(): QualitySave {
    const auto = this.choiceValue === 'auto';
    return {
      quality: this.choiceValue,
      measuredQuality: auto ? this.measuredTier : null,
      foliage: this.foliageChoiceValue,
    };
  }

  public reset(): void {
    this.measuredTier = null;
    this.foliageChoiceValue = 'auto';
    this.choice = 'auto';
  }

  public update(timestamp: number, live: boolean): void {
    if (!this.watching) return;
    if (!live) {
      this.windowStart = 0;
      return;
    }
    if (this.windowStart === 0) {
      this.windowStart = timestamp;
      this.windowFrames = 0;
      return;
    }
    this.windowFrames++;
    const elapsed = timestamp - this.windowStart;
    if (elapsed < QUALITY_AUTO.windowMs) return;

    this.lastFpsValue = (this.windowFrames * 1000) / elapsed;
    this.windowStart = 0;
    if (this.settling) {
      this.settling = false;
      return;
    }
    if (this.lastFpsValue < QUALITY_AUTO.minFps) {
      this.stepDown();
      return;
    }
    this.calmWindows++;
    if (this.calmWindows < QUALITY_AUTO.calmWindows) return;
    this.watching = false;
    this.events.emit('settled', this.tierValue);
  }

  private startWatch(): void {
    this.watching = true;
    this.windowStart = 0;
    this.calmWindows = 0;
    this.settling = false;
  }

  private stepDown(): void {
    const index = QUALITY_TIER_ORDER.indexOf(this.tierValue);
    const lower = QUALITY_TIER_ORDER[index - 1];
    if (!lower) {
      this.watching = false;
      return;
    }
    this.tierValue = lower;
    this.measuredTier = lower;
    this.settling = true;
    this.calmWindows = 0;
    this.events.emit('changed');
    this.events.emit('lowered', lower);
  }

  private pickTier(): QualityTier {
    if (this.choiceValue !== 'auto') return this.choiceValue;
    return this.measuredTier ?? this.guessTier;
  }

  private static guess(gpuName: string): QualityTier {
    const cores = navigator.hardwareConcurrency || 4;
    const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
    const screenPixels =
      window.screen.width *
      window.screen.height *
      Math.min(window.devicePixelRatio || 1, 2) ** 2;

    let index = QUALITY_TIER_ORDER.indexOf(gpuTier(gpuName));
    if (cores < QUALITY_MACHINE.minCores || memory < QUALITY_MACHINE.minMemory)
      index = 0;
    if (screenPixels > QUALITY_MACHINE.maxScreenPixels)
      index = Math.max(0, index - 1);
    return QUALITY_TIER_ORDER[index] ?? 'medium';
  }

  private static readGpuName(gl: WebGLRenderingContext): string {
    const extension = gl.getExtension('WEBGL_debug_renderer_info');
    const name: unknown = gl.getParameter(
      extension ? extension.UNMASKED_RENDERER_WEBGL : gl.RENDERER,
    );
    return typeof name === 'string' ? name.toLowerCase() : '';
  }

  private static isTier(value: unknown): value is QualityTier {
    return QUALITY_TIER_ORDER.some((tier) => tier === value);
  }

  private static isChoice(value: unknown): value is QualityChoice {
    return value === 'auto' || Quality.isTier(value);
  }

  private static isFoliageChoice(value: unknown): value is FoliageChoice {
    return value === 'auto' || Object.hasOwn(FOLIAGE_REACHES, String(value));
  }
}
