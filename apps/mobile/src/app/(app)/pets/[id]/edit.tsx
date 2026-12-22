import type { Pet } from '@oevpets/core';
import { useArchivePet } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Screen, spacing } from 'oev-design-system/native';
import { Alert, StyleSheet } from 'react-native';

import { ErrorText } from '@/ui/ErrorText';
import { PetForm } from '@/ui/PetForm';
import { WithPet } from '@/ui/WithPet';

export default function EditPetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen scroll style={styles.screen}>
      <WithPet id={id}>{(pet) => <Edit pet={pet} />}</WithPet>
    </Screen>
  );
}

function Edit({ pet }: { pet: Pet }) {
  const router = useRouter();
  const archive = useArchivePet();

  const ask = () =>
    Alert.alert(`Remove ${pet.name}?`, 'Nobody in the household will see this pet any more.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => archive.mutate(pet.id, { onSuccess: () => router.dismissTo('/pets') }) },
    ]);

  return (
    <>
      <PetForm start={pet} />
      <Button variant="danger" label="Remove pet" loading={archive.isPending} onPress={ask} />
      <ErrorText>{archive.error?.message}</ErrorText>
    </>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
