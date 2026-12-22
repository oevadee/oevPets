import { addDays, dayIn, momentIn } from './dates';
import type { Feeding, Food, Plan } from './food';
import { formatGrams } from './food';
import type { Household } from './households';
import { upkeepOf, type FitCheck, type Item, type Wash } from './items';
import type { Dose, Medicine } from './meds';
import { nextDose, plannedDoses, type Schedule } from './medSchedule';
import type { Pet } from './pets';

export type Reminder = { id: string; at: Date; title: string; body: string };

export type ReminderInput = {
  households: readonly Household[];
  pets: readonly Pet[];
  medicines: readonly Medicine[];
  schedules: readonly Schedule[];
  doses: readonly Dose[];
  foods: readonly Food[];
  plans: readonly Plan[];
  feedings: readonly Feeding[];
  items: readonly Item[];
  washes: readonly Wash[];
  fitChecks: readonly FitCheck[];
};

/** What this phone reminds of. */
export type ReminderChoice = { meds: boolean; meals: boolean; things: boolean };

/** iOS keeps the 64 that come soonest. One of them asks to open the app. */
export const MAX_REMINDERS = 64;
const DAYS_AHEAD = 14;
/** When to say that something is to be washed or checked that day. */
const THINGS_AT = '10:00';

/**
 * The notifications for the coming two weeks. Meds take their places first, then meals. After that, or where the
 * first one does not fit, the last one asks to open the app, which plans the next ones.
 */
export function planReminders(input: ReminderInput, choice: ReminderChoice, now: Date): Reminder[] {
  const meds = choice.meds ? medReminders(input, now) : [];
  const all = [...meds, ...(choice.meals ? mealReminders(input, now) : []), ...(choice.things ? thingReminders(input, now) : [])];
  if (all.length === 0) return [];
  const kept = all.slice(0, MAX_REMINDERS - 1);
  const dropped = all.slice(MAX_REMINDERS - 1).map(({ at }) => at.getTime());
  const at = new Date(Math.min(now.getTime() + DAYS_AHEAD * 86_400_000, ...dropped));
  return [...kept, { id: 'open', at, title: 'Open oevPets', body: 'It needs to be opened now and then to keep reminding you.' }]
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** The soonest first. */
function medReminders({ households, pets, medicines, schedules, doses }: ReminderInput, now: Date): Reminder[] {
  const logged = new Set(doses.flatMap(({ slot }) => (slot ? [`${slot.scheduleId} ${slot.day} ${slot.time}`] : [])));
  const lines = new Lines();
  for (const { id: householdId, timeZone, people } of households) {
    const today = dayIn(timeZone, now);
    for (const medicine of medicines) {
      const pet = pets.find(({ id }) => id === medicine.petId);
      if (medicine.householdId !== householdId || medicine.archived || !pet) continue;
      for (const schedule of schedules.filter(({ medicineId }) => medicineId === medicine.id)) {
        const soon = plannedDoses(schedule, today, addDays(today, DAYS_AHEAD), timeZone).filter(({ at }) => at > now);
        // One that is given every few months is planned however far away it is.
        const later = soon.length ? null : nextDose(schedule, now, timeZone);
        for (const { slot, at } of later ? [later] : soon) {
          if (logged.has(`${slot.scheduleId} ${slot.day} ${slot.time}`)) continue;
          lines.add(at, `${pet.name}: ${medicine.name}, ${schedule.dose}`, people.length > 1);
        }
      }
    }
  }
  return lines.reminders('meds', 'Time for meds', 'Check oevPets first, as somebody may have given it.');
}

function mealReminders({ households, pets, foods, plans, feedings }: ReminderInput, now: Date): Reminder[] {
  const lines = new Lines();
  for (const { id: householdId, timeZone } of households) {
    const today = dayIn(timeZone, now);
    for (const plan of plans) {
      const pet = pets.find(({ id }) => id === plan.petId);
      if (plan.householdId !== householdId || !pet) continue;
      const food = foods.find(({ id }) => id === plan.foodId)?.name;
      for (let day = today; day <= addDays(today, DAYS_AHEAD); day = addDays(day, 1)) {
        const at = momentIn(timeZone, day, plan.at);
        if (at <= now || feedings.some((feeding) => feeding.plan?.id === plan.id && feeding.plan.day === day)) continue;
        lines.add(at, `${pet.name}: ${food ? `${food}, ` : ''}${formatGrams(plan.grams)}`);
      }
    }
  }
  return lines.reminders('meals', 'Time to eat');
}

/** Only on the day itself. Today shows what waits for longer. */
function thingReminders({ households, pets, items, washes, fitChecks }: ReminderInput, now: Date): Reminder[] {
  const lines = new Lines();
  for (const { id: householdId, timeZone } of households) {
    const { washes: wash, fits } = upkeepOf(items.filter((item) => item.householdId === householdId), washes, fitChecks, pets, () => timeZone);
    const add = (day: string, line: string) => {
      const at = momentIn(timeZone, day, THINGS_AT);
      if (at > now && day <= addDays(dayIn(timeZone, now), DAYS_AHEAD)) lines.add(at, line);
    };
    for (const { item, due } of wash) add(due, `Wash: ${item.name}`);
    for (const { item, petId, due } of fits) add(due, `Check the fit: ${item.name}, ${pets.find(({ id }) => id === petId)!.name}`);
  }
  return lines.reminders('things', 'Toys and gear');
}

/** One notification for all that is due at the same moment. */
class Lines {
  private readonly moments = new Map<number, { lines: string[]; shared: boolean }>();

  add(at: Date, line: string, shared = false) {
    const moment = this.moments.get(at.getTime()) ?? { lines: [], shared: false };
    this.moments.set(at.getTime(), { lines: [...moment.lines, line], shared: moment.shared || shared });
  }

  reminders(kind: string, title: string, whenShared?: string): Reminder[] {
    return [...this.moments]
      .sort(([a], [b]) => a - b)
      .map(([at, { lines, shared }]) => ({
        id: `${kind}.${at}`,
        at: new Date(at),
        title,
        body: [...lines.sort(), ...(shared && whenShared ? [whenShared] : [])].join('\n'),
      }));
  }
}
