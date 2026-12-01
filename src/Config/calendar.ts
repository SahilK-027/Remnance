import type { CalendarConfig } from '../Types/seasons';

export const CALENDAR = {
  daysPerSeason: 3, // one day lasts DAY_NIGHT.realMinutesPerCycle
  fullMoonDay: 2,
  startDay: 1,
  seasons: ['spring', 'rain', 'autumn', 'winter'],
} as const satisfies CalendarConfig;
