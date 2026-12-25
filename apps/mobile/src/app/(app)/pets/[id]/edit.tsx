import type { Pet } from '@oevpets/core';
import { useArchivePet } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, ErrorText } from 'oev-design-system/native';
import { Alert } from 'react-native';

import { ModalScreen, useLeave } from '@/ui/ModalScreen';
import { PetForm } from '@/ui/PetForm';
import { WithPet } from '@/ui/WithPet';

export default function EditPetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ModalScreen>
      <WithPet id={id}>{(pet) => <Edit pet={pet} />}</WithPet>
    </ModalScreen>
  );
}

function Edit({ pet }: { pet: Pet }) {
  const router = useRouter();
  const leave = useLeave();
  const archive = useArchivePet(() => leave(() => router.dismissTo('/pets')));

  const ask = () =>
    Alert.alert(`Remove ${pet.name}?`, 'Nobody in the household will see this pet any more.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => archive.mutate(pet.id) },
    ]);

  return (
    <>
      <PetForm start={pet} />
      <Button variant="danger" label="Remove pet" loading={archive.isPending} onPress={ask} />
      <ErrorText>{archive.error?.message}</ErrorText>
    </>
  );
}
