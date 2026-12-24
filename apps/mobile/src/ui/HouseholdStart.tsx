import { checkHouseholdName } from '@oevpets/core';
import { useCreateHousehold, useData } from '@oevpets/data';
import { Button, SettingsCard, Text } from 'oev-design-system/native';
import { useState } from 'react';

import { Field } from './Field';
import { JoinForm } from './JoinForm';

/** The first thing after signing up: a household of one's own, or that of somebody else. */
export function HouseholdStart() {
  const { profile, newId } = useData();
  const create = useCreateHousehold();
  const [id] = useState(newId);
  const [name, setName] = useState(`${profile.displayName}'s home`.slice(0, 40));
  const [problem, setProblem] = useState<string | null>(null);

  function submit() {
    const found = checkHouseholdName(name);
    setProblem(found);
    if (!found) create.mutate({ id, name });
  }

  return (
    <>
      <Text variant="heading">Hi {profile.displayName}</Text>
      <Text color="textMuted">Pets belong to a household, so that everybody at home can take care of them.</Text>
      <SettingsCard title="Start a household" icon="house.fill">
        <Field label="Household name" autoCapitalize="words" value={name} onChangeText={setName} error={problem ?? create.error?.message} />
        <Button label="Create household" loading={create.isPending} onPress={submit} />
      </SettingsCard>
      <SettingsCard title="Join one" icon="person.2.fill">
        <JoinForm />
      </SettingsCard>
    </>
  );
}
