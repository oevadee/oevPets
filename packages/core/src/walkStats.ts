import { addDays, dayIn, mondayOf, type Day } from './dates';
import { formatDistance, formatMinutes, walkMinutes, type Walk } from './walks';

/** How many weeks the stats go back, with this one. */
export const STATS_WEEKS = 12;

/** `distance` is in metres, and only of the walks that have one. */
export type Totals = { count: number; minutes: number; distance: number };
export type Week = Totals & { monday: Day };

/** Whether it is about one pet, or all with null. */
export const ofPet = (walks: readonly Walk[], petId: string | null): Walk[] =>
  walks.filter((walk) => petId === null || walk.pets.some((pet) => pet.petId === petId));

export function totals(walks: readonly Walk[]): Totals {
  return walks.reduce(
    (sum, walk) => ({
      count: sum.count + 1,
      minutes: sum.minutes + walkMinutes(walk),
      distance: sum.distance + (walk.distance ?? 0),
    }),
    { count: 0, minutes: 0, distance: 0 },
  );
}

/** The day a walk started, at home. */
export const walkDay = (walk: Walk, zoneOf: (householdId: string) => string): Day =>
  dayIn(zoneOf(walk.householdId), walk.startedAt);

/** The last weeks up to that of `today`, oldest first. A week without walks is there too. */
export function weekly(walks: readonly Walk[], zoneOf: (householdId: string) => string, today: Day): Week[] {
  const byWeek = new Map<Day, Walk[]>();
  for (const walk of walks) {
    const monday = mondayOf(walkDay(walk, zoneOf));
    byWeek.set(monday, [...(byWeek.get(monday) ?? []), walk]);
  }
  const first = addDays(mondayOf(today), -7 * (STATS_WEEKS - 1));
  return Array.from({ length: STATS_WEEKS }, (_, index) => {
    const monday = addDays(first, 7 * index);
    return { monday, ...totals(byWeek.get(monday) ?? []) };
  });
}

/** Who walked how much, most minutes first. */
export function byWalker(walks: readonly Walk[]): (Totals & { walkerId: string | null })[] {
  const walkers = [...new Set(walks.map((walk) => walk.walkerId))];
  return walkers
    .map((walkerId) => ({ walkerId, ...totals(walks.filter((walk) => walk.walkerId === walkerId)) }))
    .sort((a, b) => b.minutes - a.minutes);
}

/** Such as `2 walks · 1 h 10 min · 3.4 km`. */
export function describeTotals({ count, minutes, distance }: Totals): string {
  if (count === 0) return 'No walks';
  return [`${count} ${count === 1 ? 'walk' : 'walks'}`, formatMinutes(minutes), distance > 0 && formatDistance(distance)]
    .filter(Boolean)
    .join(' · ');
}

export type Metric = 'count' | 'minutes' | 'distance';

export const metricNames: Record<Metric, string> = { count: 'Walks', minutes: 'Time', distance: 'Distance' };

export function formatMetric(metric: Metric, value: number): string {
  if (metric === 'minutes') return formatMinutes(value);
  return metric === 'distance' ? formatDistance(value) : String(value);
}
