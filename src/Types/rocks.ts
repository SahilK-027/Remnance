import type { AssetId } from './assets';
import type { ScatterConfig } from './placement';

export interface RocksConfig {
  readonly models: readonly AssetId[];
  readonly scatter: ScatterConfig;
}
