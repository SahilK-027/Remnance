import { CALENDAR } from '../../Config/calendar';
import type { Season } from '../../Types/seasons';

export function seasonOfDay(day: number): Season {
  const index = Math.floor((day - 1) / CALENDAR.daysPerSeason);
  return CALENDAR.seasons[index] ?? 'spring';
}
