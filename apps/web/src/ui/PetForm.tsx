'use client';

import { checkPet, hasModule, speciesList, speciesOf, today, type Household, type PetDraft, type PetErrors } from '@oevpets/core';
import { useSavePet } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, Segmented, Switch, TextArea, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { CancelButton } from './CancelButton';

const SPECIES = speciesList.map(({ id, name }) => ({ value: id, label: name }));

export type PetFormProps = {
  start: PetDraft;
  isNew?: boolean;
  /** Asks where a new pet lives when there is more than one. */
  households?: Household[];
};

export function PetForm({ start, isNew = false, households = [] }: PetFormProps) {
  const router = useRouter();
  const save = useSavePet(isNew);
  const [pet, setPet] = useState(start);
  const [errors, setErrors] = useState<PetErrors>({});
  const edit = (change: Partial<PetDraft>) => setPet((now) => ({ ...now, ...change }));

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = checkPet(pet, today());
    setErrors(found);
    if (Object.keys(found).length) return;
    save.mutate(pet, { onSuccess: () => router.replace(`/pets/${pet.id}`) });
  }

  return (
    <Card>
      <form className="stack" onSubmit={submit} noValidate>
        {households.length > 1 ? (
          <Segmented
            label="Household"
            value={pet.householdId}
            onChange={(householdId) => edit({ householdId })}
            options={households.map(({ id, name }) => ({ value: id, label: name }))}
          />
        ) : null}
        <Segmented label="Type of pet" value={pet.species} onChange={(species) => edit({ species, modules: {} })} options={SPECIES} />
        <TextField label="Name" autoCapitalize="words" autoComplete="off" value={pet.name} onChangeText={(name) => edit({ name })} error={errors.name} />
        <TextField label="Breed" autoCapitalize="words" autoComplete="off" value={pet.breed} onChangeText={(breed) => edit({ breed })} error={errors.breed} />
        <TextField
          label="Birth date"
          type="date"
          max={today()}
          value={pet.birthDate ?? ''}
          onChangeText={(day) => edit({ birthDate: day || null })}
          note="Leave empty when you do not know."
          error={errors.birthDate}
        />
        {pet.birthDate ? (
          <Switch label="This is a guess" value={pet.birthDateEstimated} onChange={(birthDateEstimated) => edit({ birthDateEstimated })} />
        ) : null}
        <TextArea
          label="Allergies"
          autoCapitalize="sentences"
          autoComplete="off"
          spellCheck
          value={pet.allergies}
          onChangeText={(allergies) => edit({ allergies })}
          note="Only a note for people. oevPets does not check foods or meds against it."
          error={errors.allergies}
        />
        {speciesOf(pet).modules.walks !== 'hidden' ? (
          <Switch
            label="Goes for walks"
            value={hasModule(pet, 'walks')}
            onChange={(walks) => edit({ modules: { ...pet.modules, walks } })}
          />
        ) : null}
        {save.error ? <p role="alert" className="oev-error">{save.error.message}</p> : null}
        <div className="row">
          <Button type="submit" label={isNew ? 'Add pet' : 'Save'} loading={save.isPending} />
          <CancelButton form={pet} />
        </div>
      </form>
    </Card>
  );
}
