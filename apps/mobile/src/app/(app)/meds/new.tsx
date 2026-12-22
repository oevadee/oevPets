import type { Pet } from '@oevpets/core';
import { useMedicineForm } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Screen, spacing, Text } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { ScheduleFields } from '@/meds/ScheduleFields';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { WithPet } from '@/ui/WithPet';

export default function NewMedicineScreen() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  return (
    <Screen scroll style={styles.screen}>
      <WithPet id={petId}>{(pet) => <Form pet={pet} />}</WithPet>
    </Screen>
  );
}

function Form({ pet }: { pet: Pet }) {
  const router = useRouter();
  const { medicine, errors, edit, schedule, ...form } = useMedicineForm({
    pet,
    onSaved: ({ id }) => {
      router.back();
      router.push(`/meds/${id}`);
    },
  });
  return (
    <>
      <Text variant="heading">For {pet.name}</Text>
      <Field label="Name" autoCapitalize="sentences" value={medicine.name} onChangeText={(name) => edit({ name })} error={errors.name} />
      <ScheduleFields form={schedule} />
      <Field label="Notes" autoCapitalize="sentences" multiline value={medicine.note} onChangeText={(note) => edit({ note })} note="Such as “with food”." error={errors.note} />
      <ErrorText>{form.problem}</ErrorText>
      <Button label="Add medicine" loading={form.saving} onPress={form.submit} />
      <Button variant="quiet" label="Cancel" onPress={() => router.back()} />
    </>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
