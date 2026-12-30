import type { SliceLimits } from '../../Types/warmUp';
import { nextFrame } from './nextFrame';

/** Works through a list a few milliseconds at a time, with a frame between. */
export async function inSlices<Item>(
  items: readonly Item[],
  limits: SliceLimits,
  work: (item: Item) => void,
): Promise<void> {
  const { sliceMs, perFrame = items.length, isStopped } = limits;
  let started = performance.now();
  let count = 0;
  for (const item of items) {
    if (isStopped()) return;
    work(item);
    count++;
    const spent = performance.now() - started;
    if (count < perFrame && spent < sliceMs) continue;
    await nextFrame();
    started = performance.now();
    count = 0;
  }
}
