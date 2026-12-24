import { describePet, today, type Pet } from '@oevpets/core';
import { useSetPhoto } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Screen, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { Meals } from '@/food/Meals';
import { Medicines } from '@/meds/Medicines';
import { PhotoButton } from '@/photo/PhotoButton';
import { PetThings } from '@/things/PetThings';
import { Photo } from '@/ui/Avatar';
import { DetailHead } from '@/ui/DetailHead';
import { Measurements } from '@/ui/Measurements';
import { WithPet } from '@/ui/WithPet';

export default function PetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen scroll style={styles.screen}>
      <WithPet id={id}>{(pet) => <Details pet={pet} />}</WithPet>
    </Screen>
  );
}

function Details({ pet }: { pet: Pet }) {
  const router = useRouter();
  const setPhoto = useSetPhoto();
  return (
    <>
      <DetailHead picture={<Photo of={pet} size={120} />} title={pet.name} line={describePet(pet, today())}>
        <PhotoButton has={!!pet.photoPath} saving={setPhoto.isPending} problem={setPhoto.error?.message} onChoose={({ jpeg }) => setPhoto.mutate({ pet, jpeg })} />
        <Button variant="secondary" label="Edit" onPress={() => router.push(`/pets/${pet.id}/edit`)} />
      </DetailHead>
      {pet.allergies ? (
        <SettingsCard title="Allergies" icon="exclamationmark.triangle.fill">
          <Text>{pet.allergies}</Text>
        </SettingsCard>
      ) : null}
      <Medicines pet={pet} />
      <Meals pet={pet} />
      <PetThings pet={pet} />
      <Measurements pet={pet} />
    </>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
