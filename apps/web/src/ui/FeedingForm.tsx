'use client';

import type { FeedingFields } from '@oevpets/core';
import { useFeedingForm, type Home } from '@oevpets/data';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Card, Chip, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { fromLocal, toLocal } from '@/lib/dates';

import { CancelButton } from './CancelButton';

export function FeedingForm({ start, isNew = false, home }: { start: FeedingFields; isNew?: boolean; home: Home }) {
  const router = useRouter();
  const { feeding, errors, edit, ...form } = useFeedingForm({ start, isNew, home, onSaved: () => router.back() });
  const [fedAt, setFedAt] = useState(() => toLocal(start.fedAt));

  function submit(event: FormEvent) {
    event.preventDefault();
    form.submit();
  }

  return (
    <Card>
      <form className="stack" onSubmit={submit} noValidate>
        <fieldset className="choices">
          <legend className="oev-field-label">Who ate</legend>
          <div className="row">
            {home.pets.map(({ id, name }) => <Chip key={id} label={name} selected={feeding.petId === id} onPress={() => form.choosePet(id)} />)}
          </div>
          {errors.petId ? <p role="alert" className="oev-error">{errors.petId}</p> : null}
        </fieldset>
        <fieldset className="choices">
          <legend className="oev-field-label">What</legend>
          <div className="row">
            {form.foods.map(({ id, name }) => <Chip key={id} label={name} selected={feeding.foodId === id} onPress={() => edit({ foodId: id })} />)}
            {form.foods.length === 0 ? <Link href="/food/new">Add a food first</Link> : null}
          </div>
          {errors.foodId ? <p role="alert" className="oev-error">{errors.foodId}</p> : null}
        </fieldset>
        <div className="fields">
          <TextField label="Grams" inputMode="numeric" autoComplete="off" value={feeding.grams} onChangeText={(grams) => edit({ grams })} error={errors.grams} />
          <TextField
            label="When"
            type="datetime-local"
            max={toLocal(new Date().toISOString())}
            value={fedAt}
            onChangeText={(local) => {
              setFedAt(local);
              edit({ fedAt: fromLocal(local) });
            }}
            error={errors.fedAt}
          />
        </div>
        {form.people.length > 1 ? (
          <fieldset className="choices">
            <legend className="oev-field-label">Fed by</legend>
            <div className="row">
              {form.people.map(({ userId, displayName }) => (
                <Chip key={userId} label={displayName} selected={feeding.fedBy === userId} onPress={() => edit({ fedBy: userId })} />
              ))}
            </div>
          </fieldset>
        ) : null}
        {form.problem ? <p role="alert" className="oev-error">{form.problem}</p> : null}
        <div className="row">
          <Button type="submit" label={isNew ? 'Log food' : 'Save'} loading={form.saving} />
          <CancelButton form={feeding} />
        </div>
      </form>
    </Card>
  );
}
