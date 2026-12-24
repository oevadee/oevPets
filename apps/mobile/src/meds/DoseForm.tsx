import { VET_ADVICE, type Dose, type Medicine } from '@oevpets/core';
import { useDoseForm, type Home } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, Segmented, Text } from 'oev-design-system/native';

import { shortDay } from '@/dates';
import { ChipGroup } from '@/ui/ChipGroup';
import { ErrorText } from '@/ui/ErrorText';
import { CancelButton } from '@/ui/ModalScreen';
import { MomentField } from '@/ui/MomentField';

import { useNotLogged } from './useLogDose';

const STATUSES: { value: Dose['status']; label: string }[] = [
  { value: 'given', label: 'Given' },
  { value: 'skipped', label: 'Skipped' },
];

export function DoseForm({ start, medicine, isNew = false, home }: { start: Dose; medicine: Medicine; isNew?: boolean; home: Home }) {
  const router = useRouter();
  const close = () => router.back();
  const onNotLogged = useNotLogged(close);
  const { dose, edit, ...form } = useDoseForm({ start, isNew, households: home.households, onSaved: close, onNotLogged });
  const pet = home.pets.find(({ id }) => id === medicine.petId);
  return (
    <>
      <Text variant="heading">{medicine.name}</Text>
      <Text>{[pet?.name, dose.dose].filter(Boolean).join(' · ')}</Text>
      <Text variant="caption" color="textMuted">
        {dose.slot ? `Planned for ${shortDay(dose.slot.day)}, ${dose.slot.time}` : 'Not one of the planned doses'}
      </Text>
      <Segmented label="What happened" value={dose.status} onChange={(status) => edit({ status })} options={STATUSES} />
      <MomentField label="When" value={new Date(dose.at)} onChange={(date) => edit({ at: date.toISOString() })} error={form.error} />
      {form.people.length > 1 ? (
        <ChipGroup
          label="By"
          options={form.people.map(({ userId, displayName }) => ({ id: userId, name: displayName }))}
          value={dose.givenBy}
          onChange={(givenBy) => edit({ givenBy })}
        />
      ) : null}
      {isNew && dose.slot ? <Text variant="caption">{VET_ADVICE}</Text> : null}
      <ErrorText>{form.problem}</ErrorText>
      <Button label={isNew ? 'Log' : 'Save'} loading={form.saving} onPress={form.submit} />
      <CancelButton form={dose} />
    </>
  );
}
