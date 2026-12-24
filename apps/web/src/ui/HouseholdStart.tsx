'use client';

import { checkHouseholdName } from '@oevpets/core';
import { useCreateHousehold, useData } from '@oevpets/data';
import { Button, Card, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { JoinForm } from './JoinForm';

/** The first thing after signing up: a household of one's own, or that of somebody else. */
export function HouseholdStart() {
  const { profile, newId } = useData();
  const create = useCreateHousehold();
  const [id] = useState(newId);
  const [name, setName] = useState(`${profile.displayName}'s home`.slice(0, 40));
  const [problem, setProblem] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = checkHouseholdName(name);
    setProblem(found);
    if (!found) create.mutate({ id, name });
  }

  return (
    <>
      <h1 className="oev-title">Hi {profile.displayName}</h1>
      <p className="oev-muted">Pets belong to a household, so that everybody at home can take care of them.</p>
      <Card title="Start a household">
        <form className="stack" onSubmit={submit} noValidate>
          <TextField label="Household name" autoCapitalize="words" value={name} onChangeText={setName} error={problem ?? create.error?.message} />
          <Button type="submit" label="Create household" loading={create.isPending} />
        </form>
      </Card>
      <Card title="Join one">
        <JoinForm />
      </Card>
    </>
  );
}
