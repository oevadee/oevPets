import { addDays, momentIn, type Day } from './dates';

/** `every` counts them. Weeks and months are apart, because 12 weeks are not 3 months. */
export type Repeat = 'days' | 'weeks' | 'months' | 'as_needed';

export type Schedule = {
  id: string;
  householdId: string;
  medicineId: string;
  /** The words of the label or the vet. Nothing reads them. */
  dose: string;
  repeat: Repeat;
  every: number;
  /** The times at home, such as `08:00`, in their order. None when it is given as needed. */
  times: string[];
  startsOn: Day;
  /** The last day. Null when it goes on. */
  endsOn: Day | null;
  /** Nothing is due before this moment. */
  createdAt: string;
};

/** A planned dose. It is known by its schedule, day and time at home, also when the time zone changes. */
export type Slot = { scheduleId: string; day: Day; time: string };
export type PlannedDose = { slot: Slot; at: Date };

const daysBetween = (from: Day, to: Day) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const monthsBetween = (from: Day, to: Day) =>
  (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));

/** The same day some months later, or the last one of a month that is too short. */
function addMonths(day: Day, count: number): Day {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(year, month - 1 + count + 1, 0));
  last.setUTCDate(Math.min(date, last.getUTCDate()));
  return last.toISOString().slice(0, 10);
}

/** The day of a repetition, counted from the first one. */
function dayNumber({ repeat, every, startsOn }: Schedule, n: number): Day {
  // Always from the first day, so that the 31st comes back after February.
  if (repeat === 'months') return addMonths(startsOn, n * every);
  return addDays(startsOn, n * every * (repeat === 'weeks' ? 7 : 1));
}

/** The number of the first repetition on a day or after it. */
function numberFrom(schedule: Schedule, day: Day): number {
  const { repeat, every, startsOn } = schedule;
  if (day <= startsOn) return 0;
  if (repeat !== 'months') return Math.ceil(daysBetween(startsOn, day) / (every * (repeat === 'weeks' ? 7 : 1)));
  const n = Math.floor(monthsBetween(startsOn, day) / every);
  return dayNumber(schedule, n) >= day ? n : n + 1;
}

const plannedOn = (schedule: Schedule, day: Day, zone: string): PlannedDose[] =>
  schedule.times
    .map((time) => ({ slot: { scheduleId: schedule.id, day, time }, at: momentIn(zone, day, time) }))
    .filter(({ at }) => at.getTime() >= Date.parse(schedule.createdAt));

const goesOn = ({ endsOn }: Schedule, day: Day) => endsOn === null || day <= endsOn;

/** The planned doses from one day to another, both included. */
export function plannedDoses(schedule: Schedule, from: Day, to: Day, zone: string): PlannedDose[] {
  const planned: PlannedDose[] = [];
  if (schedule.repeat === 'as_needed') return planned;
  for (let n = numberFrom(schedule, from); ; n++) {
    const day = dayNumber(schedule, n);
    if (day > to || !goesOn(schedule, day)) return planned;
    planned.push(...plannedOn(schedule, day, zone));
  }
}

/** The first planned dose after a moment. Null when there is none. */
export function nextDose(schedule: Schedule, after: Date, zone: string): PlannedDose | null {
  if (schedule.repeat === 'as_needed') return null;
  // A day early, as it may still be yesterday there.
  const first = numberFrom(schedule, addDays(after.toISOString().slice(0, 10), -1));
  // One that was made today for this morning only has its next dose a repetition later.
  for (let n = first; ; n++) {
    const day = dayNumber(schedule, n);
    if (!goesOn(schedule, day)) return null;
    const next = plannedOn(schedule, day, zone).find(({ at }) => at > after);
    if (next) return next;
  }
}

/** The last planned dose until a moment. Null when there was none. */
export function lastDose(schedule: Schedule, until: Date, zone: string): PlannedDose | null {
  if (schedule.repeat === 'as_needed') return null;
  // Tomorrow may have begun there.
  for (let n = numberFrom(schedule, addDays(until.toISOString().slice(0, 10), 2)); n >= 0; n--) {
    const day = dayNumber(schedule, n);
    if (!goesOn(schedule, day)) continue;
    const planned = plannedOn(schedule, day, zone);
    const last = planned.filter(({ at }) => at <= until).at(-1);
    if (last) return last;
    // It is older than the schedule itself.
    if (momentIn(zone, day, '23:59').getTime() < Date.parse(schedule.createdAt)) return null;
  }
  return null;
}

const plural = (count: number, unit: string) => (count === 1 ? `Every ${unit}` : `Every ${count} ${unit}s`);

/** Such as `Every 12 weeks at 08:00` or `As needed`. */
export function describeRepeat({ repeat, every, times }: Pick<Schedule, 'repeat' | 'every' | 'times'>): string {
  if (repeat === 'as_needed') return 'As needed';
  const at = times.length > 1 ? `${times.slice(0, -1).join(', ')} and ${times.at(-1)}` : times[0];
  return `${plural(every, repeat.slice(0, -1))} at ${at}`;
}
