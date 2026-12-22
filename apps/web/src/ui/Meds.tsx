'use client';

import {
  dayIn, describeRepeat, describeTaken, dosesToday, DOUBLE_DOSE, mayBeDouble, VET_ADVICE,
  type Dose, type DueDose, type Medicine, type Pet, type Schedule,
} from '@oevpets/core';
import {
  useData, useDoses, useHouseholds, useMedicines, useNow, useRecordDose, useSchedules, useZoneOf, type Recorded,
} from '@oevpets/data';
import Link from 'next/link';
import { Button, EmptyState, Loading } from 'oev-design-system/web';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

import { momentOf, shortDay, timeOf } from '@/lib/dates';

import { Problem } from './Problem';

export const isOver = ({ startsOn, endsOn }: Schedule, today: string) => endsOn !== null && (endsOn < today || endsOn < startsOn);
export const describeSchedule = (schedule: Schedule) => `${schedule.dose} · ${describeRepeat(schedule)}`;

/** Loads a medicine with its schedules, and says so when there is none. */
export function WithMedicine({ id, children }: { id: string; children: (medicine: Medicine, schedules: Schedule[]) => ReactNode }) {
  const router = useRouter();
  const medicines = useMedicines();
  const schedules = useSchedules();
  const failed = medicines.isLoadingError ? medicines : schedules.isLoadingError ? schedules : null;
  if (failed) return <Problem error={failed.error!} onRetry={failed.refetch} />;
  if (!medicines.data || !schedules.data) return <Loading />;
  const medicine = medicines.data.find((one) => one.id === id);
  if (!medicine) {
    return <EmptyState title="This medicine is not here" body="It may have been removed." action={{ label: 'All pets', onPress: () => router.replace('/pets') }} />;
  }
  return children(medicine, schedules.data.filter(({ medicineId }) => medicineId === id));
}

/** Says who had already given a dose. Undefined when it was logged. */
export const describeRecorded = (result: Recorded | undefined): string | undefined =>
  typeof result === 'object' ? `${describeTaken(result.taken, result.by, timeOf(result.taken.at))} Nothing more was logged.` : undefined;

/** Who gave a dose, or skipped it, and when. Opens it. */
export function DoseLine({ dose, name, withDay = false }: { dose: Dose; name?: string; withDay?: boolean }) {
  const { data: households = [] } = useHouseholds();
  const { data: doses = [] } = useDoses();
  const people = households.find(({ id }) => id === dose.householdId)?.people ?? [];
  const by = people.length > 1 && people.find(({ userId }) => userId === dose.givenBy)?.displayName;
  const what = dose.status === 'given' ? 'Given' : 'Skipped';
  return (
    <Link href={`/doses/${dose.id}`} className="oev-note">
      {name ? `${name} · ${dose.dose} · ` : ''}
      {withDay ? `${what} ${momentOf(dose.at)}` : `${what} at ${timeOf(dose.at)}`}
      {by ? ` by ${by}` : ''}
      {mayBeDouble(dose, doses) ? <span className="oev-error"> {DOUBLE_DOSE}</span> : null}
    </Link>
  );
}

const STATES = { due: 'Due now', late: 'Late', missed: 'Missed', later: null, logged: null } as const;
/** A dose that comes later has its button from this long before. Until then its link logs it. */
const EARLY = 2 * 60 * 60_000;

/** The doses of a pet today, what is still open from before, and what it had besides. */
export function TodayMeds({ pet }: { pet: Pet }) {
  const now = useNow();
  const zone = useZoneOf()(pet.householdId);
  const { profile, newId } = useData();
  const { data: medicines = [] } = useMedicines();
  const { data: schedules = [] } = useSchedules();
  const { data: doses = [] } = useDoses();
  const record = useRecordDose();
  const taken = describeRecorded(record.data);
  const { due, extras } = dosesToday(pet.id, medicines, schedules, doses, now, zone);
  if (due.length + extras.length === 0) return null;
  const today = dayIn(zone, now);
  const hasButton = ({ state, at }: DueDose) =>
    state === 'due' || state === 'late' || (state === 'later' && at.getTime() - now.getTime() <= EARLY);
  return (
    <ul className="meals" aria-label={`Meds of ${pet.name}`}>
      {due.map((planned) => {
        const { slot, medicine, schedule, logged, state } = planned;
        const name = `${slot.day === today ? '' : `${shortDay(slot.day)}, `}${slot.time} · ${medicine.name} · ${schedule.dose}`;
        const query = new URLSearchParams({ medicine: medicine.id, schedule: schedule.id, day: slot.day, time: slot.time });
        return (
          <li key={`${slot.scheduleId} ${slot.day} ${slot.time}`} className="row">
            <span className="grow">
              {logged.length ? name : <Link href={`/doses/new?${query}`}>{name}</Link>}
              {STATES[state] ? <span className={state === 'due' ? 'oev-note' : 'oev-error block'}>{STATES[state]}</span> : null}
              {logged.map((dose) => <DoseLine key={dose.id} dose={dose} />)}
            </span>
            {hasButton(planned) ? (
              <Button
                small
                variant="soft"
                label="Give"
                aria-label={`Give ${pet.name} ${schedule.dose} of ${medicine.name}, ${slot.time}`}
                loading={record.isPending}
                onPress={() => record.mutate({
                  id: newId(), householdId: pet.householdId, medicineId: medicine.id, slot, dose: schedule.dose,
                  status: 'given', at: new Date().toISOString(), givenBy: profile.userId,
                })}
              />
            ) : null}
          </li>
        );
      })}
      {extras.map(({ dose, medicine }) => <li key={dose.id}><DoseLine dose={dose} name={medicine.name} /></li>)}
      {due.some(({ state }) => state === 'late' || state === 'missed') ? <li className="oev-note">{VET_ADVICE}</li> : null}
      {taken || record.error ? <li role="alert" className={taken ? undefined : 'oev-error'}>{taken ?? record.error?.message}</li> : null}
    </ul>
  );
}
