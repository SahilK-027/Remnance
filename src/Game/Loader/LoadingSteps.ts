import { MAIN_LOADER } from '../../Config/loader';
import type { LoadingStep } from '../../Types/loader';

export default class LoadingSteps {
  private readonly shares: Map<LoadingStep, number>;
  private readonly onProgress: (progress: number) => void;

  public constructor(onProgress: (progress: number) => void) {
    this.shares = new Map();
    this.onProgress = onProgress;
  }

  public report(step: LoadingStep, share: number): void {
    this.shares.set(step, Math.max(share, this.shares.get(step) ?? 0));
    const { builtAt, steps } = MAIN_LOADER;
    let done = 0;
    for (const [name, reached] of this.shares) done += steps[name] * reached;
    this.onProgress(builtAt + (1 - builtAt) * done);
  }
}
