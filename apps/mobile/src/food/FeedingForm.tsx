import type { FeedingFields } from '@oevpets/core';
import { useFeedingForm, type Home } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button } from 'oev-design-system/native';

import { ChipGroup } from '@/ui/ChipGroup';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { CancelButton } from '@/ui/ModalScreen';
import { MomentField } from '@/ui/MomentField';

export function FeedingForm({ start, isNew = false, home }: { start: FeedingFields; isNew?: boolean; home: Home }) {
  const router = useRouter();
  const { feeding, errors, edit, ...form } = useFeedingForm({ start, isNew, home, onSaved: () => router.back() });
  return (
    <>
      <ChipGroup label="Who ate" options={home.pets} value={feeding.petId} onChange={form.choosePet} error={errors.petId} />
      <ChipGroup label="What" options={form.foods} value={feeding.foodId} onChange={(foodId) => edit({ foodId })} error={errors.foodId} />
      {form.foods.length === 0 ? <Button variant="soft" label="Add a food first" onPress={() => router.push('/food/new')} /> : null}
      <Field label="Grams" keyboardType="number-pad" value={feeding.grams} onChangeText={(grams) => edit({ grams })} error={errors.grams} />
      <MomentField label="When" value={new Date(feeding.fedAt)} onChange={(date) => edit({ fedAt: date.toISOString() })} error={errors.fedAt} />
      {form.people.length > 1 ? (
        <ChipGroup
          label="Fed by"
          options={form.people.map(({ userId, displayName }) => ({ id: userId, name: displayName }))}
          value={feeding.fedBy}
          onChange={(fedBy) => edit({ fedBy })}
        />
      ) : null}
      <ErrorText>{form.problem}</ErrorText>
      <Button label={isNew ? 'Add' : 'Save'} loading={form.saving} onPress={form.submit} />
      <CancelButton form={feeding} />
    </>
  );
}
