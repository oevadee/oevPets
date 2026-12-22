/** Days are text such as `2026-12-22`: a birthday has no time zone. */
export type Day = string;

/** Today where this device is. */
export function today(now = new Date()): Day {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function isDay(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** `3 years`, `5 months` or `2 weeks`. */
export function age(born: Day, on: Day): string {
  const [y1 = 0, m1 = 0, d1 = 0] = born.split('-').map(Number);
  const [y2 = 0, m2 = 0, d2 = 0] = on.split('-').map(Number);
  const months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  const count = (value: number, unit: string) => `${value} ${unit}${value === 1 ? '' : 's'}`;
  if (months >= 24) return count(Math.floor(months / 12), 'year');
  if (months >= 2) return count(months, 'month');
  const days = Math.max(0, Math.round((Date.parse(on) - Date.parse(born)) / 86_400_000));
  return days >= 7 ? count(Math.floor(days / 7), 'week') : count(days, 'day');
}

/** The day it was in a time zone at a moment. Midnight is not at the same time everywhere. */
export function dayIn(timeZone: string, moment: string | Date): Day {
  // Sweden writes days the way we store them.
  return new Date(moment).toLocaleDateString('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
}

export function addDays(day: Day, count: number): Day {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

/** The Monday of its week. */
export function mondayOf(day: Day): Day {
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
}

/** The moment when clocks in a time zone show a time. The first one when they show it twice. */
export function momentIn(timeZone: string, day: Day, time: string): Date {
  const asUtc = Date.parse(`${day}T${time}:00Z`);
  // How far ahead that zone's clocks are of UTC, at a moment.
  const ahead = (moment: number) => {
    const [y, m, d, h, min] = new Date(moment)
      .toLocaleString('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .match(/\d+/g)!.map(Number) as [number, number, number, number, number];
    return Date.UTC(y, m - 1, d, h, min) - Math.floor(moment / 60_000) * 60_000;
  };
  // The clocks change at most once within a day around it.
  const [before, after] = [ahead(asUtc - 86_400_000), ahead(asUtc + 86_400_000)];
  const early = asUtc - before;
  if (before === after || ahead(early) === before) return new Date(early);
  // After the change. A time that the clocks skipped comes as much later as they skipped, as on an iPhone.
  return new Date(ahead(asUtc - after) === after ? asUtc - after : early);
}
