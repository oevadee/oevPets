'use client';

import type { Pet } from '@oevpets/core';
import { useMedicineForm } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, TextField } from 'oev-design-system/web';
import type { FormEvent } from 'react';

import { CancelButton } from '@/ui/CancelButton';
import { ScheduleFields } from '@/ui/ScheduleFields';
import { WithPet } from '@/ui/WithPet';

export function NewMedicine({ petId }: { petId: string }) {
  return (
    <>
      <h1 className="oev-title">Add a medicine</h1>
      <WithPet id={petId}>{(pet) => <Form pet={pet} />}</WithPet>
    </>
  );
}

function Form({ pet }: { pet: Pet }) {
  const router = useRouter();
  const { medicine, errors, edit, schedule, ...form } = useMedicineForm({ pet, onSaved: ({ id }) => router.replace(`/meds/${id}`) });

  function submit(event: FormEvent) {
    event.preventDefault();
    form.submit();
  }

  return (
    <Card title={`For ${pet.name}`}>
      <form className="stack" onSubmit={submit} noValidate>
        <TextField label="Name" autoComplete="off" value={medicine.name} onChangeText={(name) => edit({ name })} error={errors.name} />
        <ScheduleFields form={schedule} />
        <TextField label="Notes" autoComplete="off" value={medicine.note} onChangeText={(note) => edit({ note })} note="Such as “with food”." error={errors.note} />
        {form.problem ? <p role="alert" className="oev-error">{form.problem}</p> : null}
        <div className="row">
          <Button type="submit" label="Add medicine" loading={form.saving} />
          <CancelButton form={[medicine, schedule.fields]} />
        </div>
      </form>
    </Card>
  );
}
