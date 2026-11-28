export interface WindConfig {
  readonly speed: number;
  readonly direction: readonly [number, number];
  readonly gust: number;
  readonly timeWrap: number;
}
