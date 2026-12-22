import type { Client } from './account';
import { addDays, dayIn, isDay, type Day } from './dates';
import { CloudError } from './errors';
import { lastDose, nextDose, plannedDoses, type PlannedDose, type Repeat, type Schedule, type Slot } from './medSchedule';

export type Medicine = {
  id: string;
  householdId: string;
  petId: string;
  name: string;
  note: string;
  /** No longer given. It is still loaded, as its doses are. */
  archived: boolean;
};

/** What was given or skipped. */
export type Dose = {
  id: string;
  householdId: string;
  medicineId: string;
  /** The planned dose it was, or null when it was given as needed. */
  slot: Slot | null;
  /** As it was at that time. */
  dose: string;
  status: 'given' | 'skipped';
  at: string;
  /** Null when that person deleted their account. */
  givenBy: string | null;
};

/** How far back doses are loaded. */
export const DOSE_DAYS = 120;

/** What the app says about a dose that was not given in time. It never says more than this. */
export const VET_ADVICE = 'Contact your vet before you give a late or missed dose.';
/** Next to where a dose is entered. */
export const DOSE_NOTE = 'As your vet or the label says. oevPets does not check it.';

/** A planned dose counts as late after this. */
const LATE_AFTER = 60 * 60_000;
/** The last one of a course has no next one that ends its time. */
const LAST_MISSED_AFTER = 24 * 60 * 60_000;

export type DoseState = 'logged' | 'later' | 'due' | 'late' | 'missed';
export type DueDose = PlannedDose & { medicine: Medicine; schedule: Schedule; state: DoseState; logged: Dose[] };

const isSlot = (a: Slot, b: Slot | null) => !!b && a.scheduleId === b.scheduleId && a.day === b.day && a.time === b.time;

function stateOf(planned: PlannedDose, schedule: Schedule, logged: Dose[], now: Date, zone: string): DoseState {
  if (logged.length) return 'logged';
  const waited = now.getTime() - planned.at.getTime();
  if (waited < 0) return 'later';
  // Once the next one is due, this one is past.
  const next = nextDose(schedule, planned.at, zone);
  if (next ? next.at <= now : waited > LAST_MISSED_AFTER) return 'missed';
  return waited > LATE_AFTER ? 'late' : 'due';
}

/** The planned doses of a medicine with what was logged, from one day to another. The oldest first. */
export function dosesOf(
  medicine: Medicine, schedules: readonly Schedule[], doses: readonly Dose[], from: Day, to: Day, now: Date, zone: string,
): DueDose[] {
  const mine = doses.filter(({ medicineId }) => medicineId === medicine.id);
  return schedules
    .filter(({ medicineId }) => medicineId === medicine.id)
    .flatMap((schedule) => plannedDoses(schedule, from, to, zone).map((planned) => {
      const logged = mine.filter(({ slot }) => isSlot(planned.slot, slot));
      return { ...planned, medicine, schedule, logged, state: stateOf(planned, schedule, logged, now, zone) };
    }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

/**
 * What Today shows for a pet: the doses of today, those that were missed since yesterday, and the last one of each
 * schedule for as long as it waits, however old. `extras` were not planned for today and were given today.
 */
export function dosesToday(
  petId: string, medicines: readonly Medicine[], schedules: readonly Schedule[], doses: readonly Dose[], now: Date, zone: string,
): { due: DueDose[]; extras: { dose: Dose; medicine: Medicine }[] } {
  const today = dayIn(zone, now);
  const mine = medicines.filter((medicine) => medicine.petId === petId);
  const due = mine.filter(({ archived }) => !archived).flatMap((medicine) => {
    const oldest = schedules
      .filter(({ medicineId }) => medicineId === medicine.id)
      .flatMap((schedule) => lastDose(schedule, now, zone)?.slot.day ?? [])
      // Older doses are not loaded, so nobody knows here whether it was given.
      .filter((day) => day > addDays(today, 1 - DOSE_DAYS))
      .reduce((a, b) => (a < b ? a : b), addDays(today, -1));
    return dosesOf(medicine, schedules, doses, oldest, today, now, zone).filter(({ slot, state }) =>
      slot.day === today || state === 'due' || state === 'late' || (state === 'missed' && slot.day >= addDays(today, -1)));
  });
  const shown = new Set(due.flatMap(({ logged }) => logged));
  const extras = doses
    .filter((dose) => !shown.has(dose) && dayIn(zone, dose.at) === today)
    .flatMap((dose) => mine.filter(({ id }) => id === dose.medicineId).map((medicine) => ({ dose, medicine })));
  return { due: due.sort((a, b) => a.at.getTime() - b.at.getTime()), extras };
}

/** Two phones without a connection both gave the same planned dose. */
export function mayBeDouble(dose: Dose, doses: readonly Dose[]): boolean {
  return dose.status === 'given' && !!dose.slot
    && doses.some((other) => other.id !== dose.id && other.status === 'given' && isSlot(dose.slot!, other.slot));
}

/** `Already given by Ben at 08:02.` Each app writes the time its own way. */
export const describeTaken = (dose: Dose, name: string | undefined, time: string): string =>
  `Already ${dose.status}${name ? ` by ${name}` : ''} at ${time}.`;
/** Before a dose is logged without asking the server. */
export const OFFLINE_DOSE = 'Somebody else may already have given it, and this phone cannot check.';
export const DOUBLE_DOSE = 'Possibly given twice. Contact your vet.';

/** What the form of a schedule holds: numbers as they were typed. */
export type ScheduleFields = Omit<Schedule, 'every' | 'createdAt'> & { every: string };
export type ScheduleErrors = { dose?: string; every?: string; times?: string; startsOn?: string; endsOn?: string };

/** `earliest` is the first day that it can begin. */
export function readSchedule(fields: ScheduleFields, earliest: Day): { schedule: Omit<Schedule, 'createdAt'> } | { errors: ScheduleErrors } {
  const errors: ScheduleErrors = {};
  const asNeeded = fields.repeat === 'as_needed';
  const dose = fields.dose.trim();
  const every = asNeeded ? 1 : Number(fields.every.trim());
  const times = asNeeded ? [] : [...new Set(fields.times)].sort();
  if (!dose || [...dose].length > 100) errors.dose = 'Enter the dose, in up to 100 characters.';
  if (!Number.isInteger(every) || every < 1 || every > 99) errors.every = 'Enter a whole number up to 99.';
  if (!asNeeded && (times.length === 0 || times.length > 8)) errors.times = 'Add one to eight times.';
  else if (times.some((time) => !/^\d{2}:\d{2}$/.test(time))) errors.times = 'Enter each time.';
  if (!isDay(fields.startsOn)) errors.startsOn = 'Choose the first day.';
  else if (fields.startsOn < earliest) errors.startsOn = 'This day has already passed, or has a dose of the old schedule.';
  if (fields.endsOn !== null && (!isDay(fields.endsOn) || fields.endsOn < fields.startsOn)) errors.endsOn = 'The last day cannot be before the first.';
  return Object.keys(errors).length ? { errors } : { schedule: { ...fields, dose, every, times } };
}

/** The first day for a new schedule in place of an old one: after every dose of the old one that is logged. */
export function earliestChange(old: Schedule, doses: readonly Dose[], today: Day): Day {
  return doses.reduce((day, { slot }) => (slot?.scheduleId === old.id && slot.day >= day ? addDays(slot.day, 1) : day), today);
}

export type MedicineErrors = { name?: string; note?: string };

export function checkMedicine({ name, note }: Pick<Medicine, 'name' | 'note'>): MedicineErrors {
  const errors: MedicineErrors = {};
  const { length } = [...name.trim()];
  if (length < 1 || length > 60) errors.name = 'Enter a name of up to 60 characters.';
  if ([...note.trim()].length > 500) errors.note = 'Use up to 500 characters.';
  return errors;
}

export type DoseWrite = { type: 'add' | 'change' | 'delete'; dose: Dose };

/** The doses as they are once the writes have arrived. Safe to do again when they already have. */
export function withDoses(doses: readonly Dose[], writes: readonly DoseWrite[]): Dose[] {
  const all = new Map(doses.map((dose) => [dose.id, dose]));
  for (const { type, dose } of writes) {
    if (type === 'delete') all.delete(dose.id);
    else all.set(dose.id, dose);
  }
  return [...all.values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export type Meds = ReturnType<typeof createMeds>;

export function createMeds(client: Client) {
  /** Returns the dose that somebody else had logged for the same plan. Then this one was not logged. */
  async function save(dose: Dose, isNew: boolean, offline: boolean): Promise<Dose | null> {
    const { data, error } = await client.rpc('save_dose', {
      p_id: dose.id,
      p_household: dose.householdId,
      p_new: isNew,
      p_offline: offline,
      p_medicine: dose.medicineId,
      // These may be null. The generated types do not say so.
      p_schedule: (dose.slot?.scheduleId ?? null) as string,
      p_day: (dose.slot?.day ?? null) as string,
      p_time: (dose.slot?.time ?? null) as string,
      p_dose: dose.dose,
      p_status: dose.status,
      p_at: dose.at,
      p_by: dose.givenBy as string,
    });
    if (error) throw new CloudError('save the dose', error);
    return data[0] ? toDose(data[0]) : null;
  }

  const addSchedule = async (schedule: Omit<Schedule, 'createdAt'>): Promise<void> => {
    const { error } = await client.from('med_schedules').insert({
      id: schedule.id,
      household_id: schedule.householdId,
      medicine_id: schedule.medicineId,
      dose: schedule.dose,
      repeat: schedule.repeat,
      every: schedule.every,
      times: schedule.times,
      starts_on: schedule.startsOn,
      ends_on: schedule.endsOn,
    });
    if (error && error.code !== '23505') throw new CloudError('save the schedule', error);
  };

  return {
    /** Of every household the person is in, by name. Also those that are no longer given. */
    async medicines(): Promise<Medicine[]> {
      const { data, error } = await client.from('medicines').select('id, household_id, pet_id, name, note, archived_at').order('name');
      if (error) throw new CloudError('load the medicines', error);
      return data.map((row) => ({
        id: row.id, householdId: row.household_id, petId: row.pet_id, name: row.name, note: row.note ?? '', archived: row.archived_at !== null,
      }));
    },

    /** Also those that ended, for the history. */
    async schedules(): Promise<Schedule[]> {
      const { data, error } = await client
        .from('med_schedules')
        .select('id, household_id, medicine_id, dose, repeat, every, times, starts_on, ends_on, created_at')
        .order('starts_on');
      if (error) throw new CloudError('load the schedules', error);
      return data.map((row) => ({
        id: row.id,
        householdId: row.household_id,
        medicineId: row.medicine_id,
        dose: row.dose,
        repeat: row.repeat as Repeat,
        every: row.every,
        times: row.times.map((time) => time.slice(0, 5)).sort(),
        startsOn: row.starts_on,
        endsOn: row.ends_on,
        createdAt: row.created_at,
      }));
    },

    /** Newest first. */
    async doses(since: Date): Promise<Dose[]> {
      const { data, error } = await client
        .from('doses')
        .select('id, household_id, medicine_id, schedule_id, slot_day, slot_time, dose, status, at, given_by')
        .is('deleted_at', null)
        .gte('at', since.toISOString())
        .order('at', { ascending: false });
      if (error) throw new CloudError('load the doses', error);
      return data.map(toDose);
    },

    /** Trying again is harmless. */
    async add(medicine: Medicine, schedule: Omit<Schedule, 'createdAt'>): Promise<void> {
      const { id, householdId, petId, name, note } = medicine;
      const { error } = await client
        .from('medicines')
        .insert({ id, household_id: householdId, pet_id: petId, name: name.trim(), note: note.trim() || null });
      if (error && error.code !== '23505') throw new CloudError('add the medicine', error);
      await addSchedule(schedule);
    },

    async change({ id, name, note }: Medicine): Promise<void> {
      const { error } = await client.from('medicines').update({ name: name.trim(), note: note.trim() || null }).eq('id', id);
      if (error) throw new CloudError('save the medicine', error);
    },

    /** It is no longer due. What was given stays. */
    async archive(id: string): Promise<void> {
      const { error } = await client.from('medicines').update({ archived_at: new Date().toISOString() }).eq('id', id);
      if (error) throw new CloudError('remove the medicine', error);
    },

    addSchedule,

    /** Ends the old one the day before the new one begins, so that what was planned before stays true. */
    async changeSchedule(oldId: string, schedule: Omit<Schedule, 'createdAt'>): Promise<void> {
      const { error } = await client.rpc('change_schedule', {
        p_old: oldId,
        p_id: schedule.id,
        p_dose: schedule.dose,
        p_repeat: schedule.repeat,
        p_every: schedule.every,
        p_times: schedule.times,
        p_starts_on: schedule.startsOn,
        p_ends_on: schedule.endsOn as string,
      });
      if (error) throw new CloudError('change the schedule', error);
    },

    /** Nothing of it is due from `today` on. */
    async endSchedule({ id, startsOn }: Schedule, today: Day): Promise<void> {
      const last = addDays(today > startsOn ? today : startsOn, -1);
      const { error } = await client.from('med_schedules').update({ ends_on: last }).eq('id', id);
      if (error) throw new CloudError('end the schedule', error);
    },

    /**
     * Logs a dose right now. When somebody else has already logged the same planned one, it logs nothing and
     * returns that one.
     */
    record: (dose: Dose): Promise<Dose | null> => save(dose, true, false),

    /** For what was given without a connection, and for changes. Sending the same write twice is harmless. */
    async send({ type, dose }: DoseWrite): Promise<void> {
      if (type !== 'delete') return void (await save(dose, type === 'add', true));
      const { error } = await client.rpc('delete_dose', { p_id: dose.id });
      if (error) throw new CloudError('delete the dose', error);
    },
  };
}

type DoseRow = {
  id: string; household_id: string; medicine_id: string; schedule_id: string | null; slot_day: string | null;
  slot_time: string | null; dose: string; status: string; at: string; given_by: string | null;
};
const toDose = (row: DoseRow): Dose => ({
  id: row.id,
  householdId: row.household_id,
  medicineId: row.medicine_id,
  slot: row.schedule_id && row.slot_day && row.slot_time
    ? { scheduleId: row.schedule_id, day: row.slot_day, time: row.slot_time.slice(0, 5) }
    : null,
  dose: row.dose,
  status: row.status as Dose['status'],
  at: row.at,
  givenBy: row.given_by,
});
