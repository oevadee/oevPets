'use client';

import {
  addDays, checkMedicine, dayIn, dosesOf, DOSE_DAYS, VET_ADVICE,
  type Medicine, type MedicineErrors, type Schedule,
} from '@oevpets/core';
import { useArchiveMedicine, useChangeMedicine, useDoses, useEndSchedule, useMedicines, useNow, usePets, useZoneOf } from '@oevpets/data';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, buttonClass, Card, ConfirmDialog, Loading, Page, Row, Rows, TextArea, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { shortDay } from '@/lib/dates';
import { describeSchedule, DoseLine, isOver, WithMedicine } from '@/ui/Meds';
import { Problem } from '@/ui/Problem';

export function MedicineDetails({ id }: { id: string }) {
  const { data: medicines } = useMedicines();
  const { data: pets } = usePets();
  const medicine = medicines?.find((one) => one.id === id);
  const pet = pets?.find((one) => one.id === medicine?.petId);
  return (
    <Page
      title={medicine?.name ?? 'Medicine'}
      subtitle={medicine?.archived ? 'No longer given' : null}
      back={pet ? { href: `/pets/${pet.id}`, label: pet.name } : { href: '/pets', label: 'All pets' }}
    >
      <WithMedicine id={id}>{(one, schedules) => <Details medicine={one} schedules={schedules} />}</WithMedicine>
    </Page>
  );
}

function Details({ medicine, schedules }: { medicine: Medicine; schedules: Schedule[] }) {
  const router = useRouter();
  const archive = useArchiveMedicine(() => router.replace(`/pets/${medicine.petId}`));
  const [asking, setAsking] = useState(false);
  return (
    <>
      {medicine.archived ? null : <Schedules medicine={medicine} schedules={schedules} />}
      <History medicine={medicine} schedules={schedules} />
      {medicine.archived ? null : (
        <>
          <NameAndNote medicine={medicine} />
          <Button variant="danger" label="Stop this medicine" onPress={() => setAsking(true)} />
          <ConfirmDialog
            open={asking}
            title={`Stop ${medicine.name}?`}
            message={archive.error?.message ?? 'It is no longer due, and its reminders end. What was given stays in the history.'}
            confirmLabel="Stop"
            destructive
            loading={archive.isPending}
            onConfirm={() => archive.mutate(medicine.id)}
            onCancel={() => setAsking(false)}
          />
        </>
      )}
    </>
  );
}

function Schedules({ medicine, schedules }: { medicine: Medicine; schedules: Schedule[] }) {
  const end = useEndSchedule();
  const [ending, setEnding] = useState<Schedule | null>(null);
  const today = dayIn(useZoneOf()(medicine.householdId), new Date());
  const current = schedules.filter((schedule) => !isOver(schedule, today));
  return (
    <Card title="Schedule">
      {current.length ? (
        <Rows>
          {current.map((schedule) => {
            const name = describeSchedule(schedule);
            const days = [
              schedule.startsOn > today && `from ${shortDay(schedule.startsOn)}`,
              schedule.endsOn && `until ${shortDay(schedule.endsOn)}`,
            ].filter(Boolean).join(' ');
            return (
              <div key={schedule.id} className="row">
                <Row title={name} lines={[days]} />
                <Link href={`/doses/new?medicine=${medicine.id}&schedule=${schedule.id}`} className={buttonClass({ variant: 'soft', small: true })}>
                  {schedule.repeat === 'as_needed' ? 'Log a dose' : 'Log an extra dose'}
                </Link>
                <Link href={`/meds/${medicine.id}/schedule?old=${schedule.id}`} className={buttonClass({ variant: 'secondary', small: true })} aria-label={`Change ${name}`}>Change</Link>
                <Button small variant="danger" label="End" aria-label={`End ${name}`} onPress={() => setEnding(schedule)} />
              </div>
            );
          })}
        </Rows>
      ) : <p className="oev-muted">Not planned now.</p>}
      <Link href={`/meds/${medicine.id}/schedule`}>Add a schedule</Link>
      <ConfirmDialog
        open={ending !== null}
        title="End this schedule?"
        message={end.error?.message ?? `${ending ? describeSchedule(ending) : ''} is not due any more, also not today.`}
        confirmLabel="End it"
        destructive
        loading={end.isPending}
        onConfirm={() => ending && end.mutate(ending, { onSuccess: () => setEnding(null) })}
        onCancel={() => setEnding(null)}
      />
    </Card>
  );
}

/** How many entries the history starts with. */
const PAGE = 20;

/** What was given and skipped, and what was missed in between. */
function History({ medicine, schedules }: { medicine: Medicine; schedules: Schedule[] }) {
  const { data, error, isLoadingError, refetch } = useDoses();
  const zone = useZoneOf()(medicine.householdId);
  const now = useNow();
  const [count, setCount] = useState(PAGE);
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const today = dayIn(zone, now);
  const missed = dosesOf(medicine, schedules, data, addDays(today, 2 - DOSE_DAYS), today, now, zone)
    // Nobody waits for a dose after the medicine was stopped, but the day of that is not known here.
    .filter(({ state }) => state === 'missed' && !medicine.archived);
  const entries = [
    ...data.filter(({ medicineId }) => medicineId === medicine.id).map((dose) => ({ key: dose.id, at: Date.parse(dose.at), dose, slot: null })),
    ...missed.map(({ slot, at }) => ({ key: `${slot.scheduleId} ${slot.day} ${slot.time}`, at: at.getTime(), dose: null, slot })),
  ].sort((a, b) => b.at - a.at);
  return (
    <Card title="History">
      {entries.length === 0 ? <p className="oev-muted">Nothing here yet.</p> : (
        <Rows>
          {entries.slice(0, count).map(({ key, dose, slot }) => (
            <div key={key} className="entry">{dose ? <DoseLine dose={dose} withDay /> : <span className="oev-error">{`Missed ${shortDay(slot!.day)}, ${slot!.time}`}</span>}</div>
          ))}
        </Rows>
      )}
      {entries.length > count ? <Button variant="quiet" label="Show more" onPress={() => setCount(count + PAGE)} /> : null}
      {missed.length ? <p className="oev-note">{VET_ADVICE}</p> : null}
    </Card>
  );
}

function NameAndNote({ medicine }: { medicine: Medicine }) {
  const save = useChangeMedicine();
  const [{ name, note }, setFields] = useState(medicine);
  const [errors, setErrors] = useState<MedicineErrors>({});
  const edit = (change: Partial<Medicine>) => {
    save.reset();
    setFields((now) => ({ ...now, ...change }));
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    const wrong = checkMedicine({ name, note });
    setErrors(wrong);
    if (Object.keys(wrong).length === 0) save.mutate({ ...medicine, name, note });
  }

  return (
    <Card title="Details">
      <form className="stack" onSubmit={submit} noValidate>
        <TextField label="Name" autoComplete="off" value={name} onChangeText={(text) => edit({ name: text })} error={errors.name} />
        <TextArea label="Notes" autoComplete="off" value={note} onChangeText={(text) => edit({ note: text })} error={errors.note ?? save.error?.message} />
        <div><Button type="submit" variant="secondary" label={save.isSuccess ? 'Saved' : 'Save'} loading={save.isPending} /></div>
      </form>
    </Card>
  );
}
