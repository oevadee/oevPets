'use client';

import type { Medicine, Schedule } from '@oevpets/core';
import { useDoses, useScheduleForm } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, Loading } from 'oev-design-system/web';
import type { FormEvent } from 'react';

import { shortDay } from '@/lib/dates';
import { CancelButton } from '@/ui/CancelButton';
import { WithMedicine } from '@/ui/Meds';
import { ScheduleFields } from '@/ui/ScheduleFields';

/** One more schedule, or with `old` a new one in its place. */
export function EditSchedule({ id, old }: { id: string; old: string | null }) {
  // When it can begin depends on what was given.
  const { data, isLoadingError } = useDoses();
  return (
    <WithMedicine id={id}>
      {(medicine, schedules) => (data || isLoadingError
        ? <Form medicine={medicine} old={schedules.find((schedule) => schedule.id === old) ?? null} />
        : <Loading />)}
    </WithMedicine>
  );
}

function Form({ medicine, old }: { medicine: Medicine; old: Schedule | null }) {
  const router = useRouter();
  const { schedule, ...form } = useScheduleForm({ medicine, old, onSaved: () => router.back() });

  function submit(event: FormEvent) {
    event.preventDefault();
    form.submit();
  }

  return (
    <>
      <h1 className="oev-title">{old ? 'Change the schedule' : 'Add a schedule'}</h1>
      <Card title={medicine.name}>
        <form className="stack" onSubmit={submit} noValidate>
          {old && schedule.fields.startsOn ? <p className="oev-muted">{`The old schedule goes on until the day before ${shortDay(schedule.fields.startsOn)}.`}</p> : null}
          <ScheduleFields form={schedule} />
          {form.problem ? <p role="alert" className="oev-error">{form.problem}</p> : null}
          <div className="row">
            <Button type="submit" label={old ? 'Change schedule' : 'Add schedule'} loading={form.saving} />
            <CancelButton form={schedule.fields} />
          </div>
        </form>
      </Card>
    </>
  );
}
