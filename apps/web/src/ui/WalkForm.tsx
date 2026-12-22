'use client';

import { today, type WalkFields } from '@oevpets/core';
import { useWalkForm, type Home } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, Chip, Segmented, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

/** ISO text as a `datetime-local` box wants it, in the time of this computer. */
function toLocal(iso: string): string {
  const date = new Date(iso);
  const two = (value: number) => String(value).padStart(2, '0');
  return `${today(date)}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

export function WalkForm({ start, isNew = false, home }: { start: WalkFields; isNew?: boolean; home: Home }) {
  const router = useRouter();
  const { walk, errors, edit, ...form } = useWalkForm({ start, isNew, home, onSaved: () => router.replace('/walks') });
  const [startedAt, setStartedAt] = useState(() => toLocal(start.startedAt));

  function changeStart(local: string) {
    setStartedAt(local);
    const date = new Date(local);
    edit({ startedAt: Number.isNaN(date.getTime()) ? '' : date.toISOString() });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    form.submit();
  }

  return (
    <Card>
      <form className="stack" onSubmit={submit} noValidate>
        {isNew && home.households.length > 1 ? (
          <Segmented
            label="Household"
            value={walk.householdId}
            onChange={form.moveTo}
            options={home.households.map(({ id, name }) => ({ value: id, label: name }))}
          />
        ) : null}
        <fieldset className="choices">
          <legend className="oev-field-label">Who went</legend>
          {form.pets.map((pet) => {
            const chosen = walk.pets.find(({ petId }) => petId === pet.id);
            return (
              <div key={pet.id} className="row">
                <Chip label={pet.name} selected={!!chosen} onPress={() => form.togglePet(pet.id)} />
                {chosen ? (
                  <>
                    <Chip label="Pee" aria-label={`${pet.name} pee`} selected={chosen.pee} onPress={() => form.editPet(pet.id, { pee: !chosen.pee })} />
                    <Chip label="Poop" aria-label={`${pet.name} poop`} selected={chosen.poop} onPress={() => form.editPet(pet.id, { poop: !chosen.poop })} />
                  </>
                ) : null}
              </div>
            );
          })}
          {form.pets.length === 0 ? <p className="oev-muted">No pet in this household goes for walks.</p> : null}
          {errors.pets ? <p role="alert" className="oev-error">{errors.pets}</p> : null}
        </fieldset>
        <div className="fields">
          <TextField label="Started" type="datetime-local" max={toLocal(new Date().toISOString())} value={startedAt} onChangeText={changeStart} error={errors.startedAt} />
          <TextField label="Minutes" inputMode="numeric" autoComplete="off" value={walk.minutes} onChangeText={(minutes) => edit({ minutes })} error={errors.minutes} />
          <TextField label="Distance (km)" inputMode="decimal" autoComplete="off" value={walk.distance} onChangeText={(distance) => edit({ distance })} error={errors.distance} />
        </div>
        {form.people.length > 1 ? (
          <fieldset className="choices">
            <legend className="oev-field-label">Walked by</legend>
            <div className="row">
              {form.people.map(({ userId, displayName }) => (
                <Chip key={userId} label={displayName} selected={walk.walkerId === userId} onPress={() => edit({ walkerId: userId })} />
              ))}
            </div>
          </fieldset>
        ) : null}
        <TextField label="Note" autoCapitalize="sentences" autoComplete="off" spellCheck value={walk.note} onChangeText={(note) => edit({ note })} error={errors.note} />
        {form.problem ? <p role="alert" className="oev-error">{form.problem}</p> : null}
        <div className="row">
          <Button type="submit" label={isNew ? 'Add walk' : 'Save'} loading={form.saving} />
          <Button variant="quiet" label="Cancel" onPress={() => router.back()} />
        </div>
      </form>
    </Card>
  );
}
