import { TORCH } from '../../../Config/torch';

export default class TorchSwitch {
  private readonly saveChoice: (isOn: boolean) => void;
  private isNight: boolean;
  private isOn: boolean; // Inyo's choice at night, kept across nights
  private lit: boolean;

  public constructor(isOn: boolean, saveChoice: (isOn: boolean) => void) {
    this.saveChoice = saveChoice;
    this.isNight = false;
    this.isOn = isOn;
    this.lit = false;
  }

  public get isLit(): boolean {
    return this.lit;
  }

  public toggle(): void {
    this.lit = !this.lit;
    if (!this.isNight) return;
    this.isOn = this.lit;
    this.saveChoice(this.isOn);
  }

  public update(hour: number): void {
    const isNight = hour >= TORCH.night.from || hour < TORCH.night.to;
    if (isNight === this.isNight) return;
    this.isNight = isNight;
    this.lit = isNight && (this.lit || this.isOn);
  }
}
