import type { QualityTierConfig } from '../../Types/quality';

export default class Viewport {
  private static readonly RESIZE_DELAY_MS = 300; // ms, apply resize only after the window stops changing for this long

  private widthValue: number;
  private heightValue: number;
  private dprValue: number;
  private maxDpr: number;
  private supersample: number;
  private resizeTimeout: number | null;
  private readonly onResize: () => void;

  public constructor(onResize: () => void, tier: QualityTierConfig) {
    this.onResize = onResize;
    this.maxDpr = tier.maxDpr;
    this.supersample = tier.supersample ?? 1;
    this.widthValue = window.innerWidth;
    this.heightValue = window.innerHeight;
    this.dprValue = this.dprLimit;
    this.resizeTimeout = null;
    window.addEventListener('resize', this.handleResize);
  }

  public get width(): number {
    return this.widthValue;
  }

  public get height(): number {
    return this.heightValue;
  }

  public get dpr(): number {
    return this.dprValue;
  }

  public get dprLimit(): number {
    return Math.min(window.devicePixelRatio * this.supersample, this.maxDpr);
  }

  public setDprLimit(tier: QualityTierConfig): void {
    this.maxDpr = tier.maxDpr;
    this.supersample = tier.supersample ?? 1;
    this.dprValue = this.dprLimit;
    this.onResize();
  }

  public destroy(): void {
    if (this.resizeTimeout !== null) clearTimeout(this.resizeTimeout);
    this.resizeTimeout = null;
    window.removeEventListener('resize', this.handleResize);
  }

  private readonly handleResize = (): void => {
    if (this.resizeTimeout !== null) clearTimeout(this.resizeTimeout);
    this.resizeTimeout = window.setTimeout(
      this.applyResize,
      Viewport.RESIZE_DELAY_MS,
    );
  };

  private readonly applyResize = (): void => {
    this.resizeTimeout = null;
    this.widthValue = window.innerWidth;
    this.heightValue = window.innerHeight;
    this.dprValue = this.dprLimit;
    this.onResize();
  };
}
