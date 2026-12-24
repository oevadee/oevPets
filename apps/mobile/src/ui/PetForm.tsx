import { checkPet, hasModule, speciesList, speciesOf, today, type Household, type PetDraft, type PetErrors } from '@oevpets/core';
import { useSavePet } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, Segmented } from 'oev-design-system/native';
import { useState } from 'react';

import { DayField } from './DayField';
import { ErrorText } from './ErrorText';
import { Field } from './Field';
import { CancelButton } from './ModalScreen';
import { SwitchRow } from './SwitchRow';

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

  function submit() {
    const found = checkPet(pet, today());
    setErrors(found);
    if (Object.keys(found).length) return;
    save.mutate(pet, { onSuccess: () => router.back() });
  }

  return (
    <>
      {households.length > 1 ? (
        <Segmented
          label="Household"
          value={pet.householdId}
          onChange={(householdId) => edit({ householdId })}
          options={households.map(({ id, name }) => ({ value: id, label: name }))}
        />
      ) : null}
      <Segmented label="Type of pet" value={pet.species} onChange={(species) => edit({ species, modules: {} })} options={SPECIES} />
      <Field label="Name" autoCapitalize="words" value={pet.name} onChangeText={(name) => edit({ name })} error={errors.name} />
      <Field label="Breed" autoCapitalize="words" value={pet.breed} onChangeText={(breed) => edit({ breed })} error={errors.breed} />
      <DayField
        label="Birth date"
        value={pet.birthDate}
        onChange={(birthDate) => edit({ birthDate })}
        onClear={() => edit({ birthDate: null })}
        error={errors.birthDate}
      />
      {pet.birthDate ? (
        <SwitchRow label="This is a guess" value={pet.birthDateEstimated} onChange={(birthDateEstimated) => edit({ birthDateEstimated })} />
      ) : null}
      <Field
        label="Allergies"
        autoCapitalize="sentences"
        autoCorrect
        spellCheck
        multiline
        value={pet.allergies}
        onChangeText={(allergies) => edit({ allergies })}
        note="Only a note for people. oevPets does not check foods or meds against it."
        error={errors.allergies}
      />
      {speciesOf(pet).modules.walks !== 'hidden' ? (
        <SwitchRow label="Goes for walks" value={hasModule(pet, 'walks')} onChange={(walks) => edit({ modules: { ...pet.modules, walks } })} />
      ) : null}
      <ErrorText>{save.error?.message}</ErrorText>
      <Button label={isNew ? 'Add pet' : 'Save'} loading={save.isPending} onPress={submit} />
      <CancelButton form={pet} />
    </>
  );
}
