import { describePet, today, type Pet } from '@oevpets/core';
import { useSetPhoto } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Screen, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { Meals } from '@/food/Meals';
import { Medicines } from '@/meds/Medicines';
import { PhotoButton } from '@/photo/PhotoButton';
import { PetThings } from '@/things/PetThings';
import { Photo } from '@/ui/Avatar';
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
      <View style={styles.head}>
        <Photo of={pet} size={120} />
        <Text variant="title" style={styles.centered}>{pet.name}</Text>
        <Text color="textMuted" style={styles.centered}>{describePet(pet, today())}</Text>
        <View style={styles.actions}>
          <PhotoButton has={!!pet.photoPath} saving={setPhoto.isPending} problem={setPhoto.error?.message} onChoose={({ jpeg }) => setPhoto.mutate({ pet, jpeg })} />
          <Button variant="secondary" label="Edit" onPress={() => router.push(`/pets/${pet.id}/edit`)} />
        </View>
      </View>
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

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  head: { alignItems: 'center', gap: spacing.sm },
  centered: { textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
});
