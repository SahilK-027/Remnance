import { SHRINE_HALLS } from '../../../Config/shrines';
import type { ShrineHallName } from '../../../Types/shrines';

export function isHallName(name: string): name is ShrineHallName {
  return Object.hasOwn(SHRINE_HALLS, name);
}
