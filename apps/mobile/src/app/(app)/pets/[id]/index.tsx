import { describePet, today, type Pet } from '@oevpets/core';
import { useSetPhoto } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Screen, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Meals } from '@/food/Meals';
import { Medicines } from '@/meds/Medicines';
import { choosePhoto } from '@/photo/choosePhoto';
import { PetPhoto } from '@/ui/Avatar';
import { ErrorText } from '@/ui/ErrorText';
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
  return (
    <>
      <View style={styles.head}>
        <PetPhoto pet={pet} size={120} />
        <Text variant="title" style={styles.centered}>{pet.name}</Text>
        <Text color="textMuted" style={styles.centered}>{describePet(pet, today())}</Text>
        <View style={styles.actions}>
          <PhotoButton pet={pet} />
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
      <Measurements pet={pet} />
    </>
  );
}

function PhotoButton({ pet }: { pet: Pet }) {
  const setPhoto = useSetPhoto();
  const [unreadable, setUnreadable] = useState(false);

  async function choose() {
    setUnreadable(false);
    try {
      const jpeg = await choosePhoto();
      if (jpeg) setPhoto.mutate({ pet, jpeg });
    } catch {
      setUnreadable(true);
    }
  }

  return (
    <View style={styles.photo}>
      <Button variant="soft" label={pet.photoPath ? 'Change photo' : 'Add photo'} loading={setPhoto.isPending} onPress={() => void choose()} />
      <ErrorText>{unreadable ? 'This picture cannot be opened. Try another one.' : setPhoto.error?.message}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  head: { alignItems: 'center', gap: spacing.sm },
  centered: { textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  photo: { flexShrink: 1, gap: spacing.xs },
});
