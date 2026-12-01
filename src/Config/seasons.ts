import type { SeasonsConfig } from '../Types/seasons';
import { AUTUMN } from './seasons/autumn';
import { RAIN } from './seasons/rain';
import { SPRING } from './seasons/spring';
import { WINTER } from './seasons/winter';

export const SEASONS = {
  groundMatchTone: 0.45,
  looks: { spring: SPRING, rain: RAIN, autumn: AUTUMN, winter: WINTER },
} as const satisfies SeasonsConfig;
