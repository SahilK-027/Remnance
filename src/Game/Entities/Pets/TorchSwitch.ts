import PetTorch from './PetTorch';

export default class TorchSwitch {
  private readonly torches: readonly PetTorch[];
  private readonly carrier: () => PetTorch | null;
  private readonly saveChoice: (isOn: boolean) => void;
  private isNight: boolean;
  private isOn: boolean; // Inyo's choice, kept across nights

  public constructor(
    torches: readonly PetTorch[],
    carrier: () => PetTorch | null,
    isOn: boolean,
    saveChoice: (isOn: boolean) => void,
  ) {
    this.torches = torches;
    this.carrier = carrier;
    this.saveChoice = saveChoice;
    this.isNight = false;
    this.isOn = isOn;
  }

  public get canToggle(): boolean {
    return this.isNight && this.carrier() !== null;
  }

  public get isLit(): boolean {
    return this.carrier()?.isLit ?? false;
  }

  public toggle(): void {
    if (!this.canToggle) return;
    this.isOn = !this.isLit;
    this.saveChoice(this.isOn);
    this.refresh();
  }

  public update(hour: number): void {
    const isNight = PetTorch.isNight(hour);
    if (isNight === this.isNight) return;
    this.isNight = isNight;
    this.refresh();
  }

  public refresh(): void {
    const carrier = this.carrier();
    const isLit = this.isNight && this.isOn;
    for (const torch of this.torches) torch.isLit = isLit && torch === carrier;
  }
}
