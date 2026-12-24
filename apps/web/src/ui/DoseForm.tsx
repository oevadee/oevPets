'use client';

import { VET_ADVICE, type Dose, type Medicine } from '@oevpets/core';
import { useDoseForm, type Home, type Recorded } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, Chip, Segmented, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { fromLocal, shortDay, toLocal } from '@/lib/dates';

import { CancelButton } from './CancelButton';
import { describeRecorded } from './Meds';

const STATUSES: { value: Dose['status']; label: string }[] = [
  { value: 'given', label: 'Given' },
  { value: 'skipped', label: 'Skipped' },
];

export function DoseForm({ start, medicine, isNew = false, home }: { start: Dose; medicine: Medicine; isNew?: boolean; home: Home }) {
  const router = useRouter();
  const [refused, setRefused] = useState<Recorded>();
  const taken = describeRecorded(refused);
  const { dose, edit, ...form } = useDoseForm({
    start, isNew, households: home.households, onSaved: () => router.back(), onNotLogged: setRefused,
  });
  const [at, setAt] = useState(() => toLocal(start.at));
  const pet = home.pets.find(({ id }) => id === medicine.petId);

  function submit(event: FormEvent) {
    event.preventDefault();
    form.submit();
  }

  return (
    <Card title={medicine.name}>
      <form className="stack" onSubmit={submit} noValidate>
        <p>
          {[pet?.name, dose.dose].filter(Boolean).join(' · ')}
          <span className="oev-note block">{dose.slot ? `Planned for ${shortDay(dose.slot.day)}, ${dose.slot.time}` : 'Not one of the planned doses'}</span>
        </p>
        <Segmented label="What happened" value={dose.status} onChange={(status) => edit({ status })} options={STATUSES} />
        <TextField
          label="When"
          type="datetime-local"
          max={toLocal(new Date().toISOString())}
          value={at}
          onChangeText={(local) => {
            setAt(local);
            edit({ at: fromLocal(local) });
          }}
          error={form.error}
        />
        {form.people.length > 1 ? (
          <fieldset className="choices">
            <legend className="oev-field-label">By</legend>
            <div className="row">
              {form.people.map(({ userId, displayName }) => (
                <Chip key={userId} label={displayName} selected={dose.givenBy === userId} onPress={() => edit({ givenBy: userId })} />
              ))}
            </div>
          </fieldset>
        ) : null}
        {isNew && dose.slot ? <p className="oev-note">{VET_ADVICE}</p> : null}
        {taken ? <p role="alert">{taken}</p> : null}
        {form.problem ? <p role="alert" className="oev-error">{form.problem}</p> : null}
        <div className="row">
          <Button type="submit" label={isNew ? 'Log dose' : 'Save'} loading={form.saving} />
          <CancelButton form={dose} />
        </div>
      </form>
    </Card>
  );
}
