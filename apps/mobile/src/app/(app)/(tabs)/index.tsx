import { describePet, today, type Pet } from '@oevpets/core';
import { useHouseholds, usePets } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, EmptyState, radius, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { Pressable, StyleSheet, View } from 'react-native';

import { PetPhoto } from '@/ui/Avatar';
import { HouseholdStart } from '@/ui/HouseholdStart';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

export default function PetsScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <PetList />
    </Screen>
  );
}

function PetList() {
  const router = useRouter();
  const households = useHouseholds();
  const pets = usePets();
  const failed = households.isLoadingError ? households : pets.isLoadingError ? pets : null;
  if (failed) return <Problem error={failed.error!} onRetry={failed.refetch} />;
  if (!households.data || !pets.data) return <Loading />;
  if (households.data.length === 0) return <HouseholdStart />;
  const add = () => router.push('/pets/new');
  return (
    <>
      <Text variant="title">Pets</Text>
      {pets.data.length === 0 ? (
        <EmptyState title="No pets yet" body="Add your first pet to start." action={{ label: 'Add a pet', onPress: add }} />
      ) : (
        <>
          {pets.data.map((pet) => <PetRow key={pet.id} pet={pet} onPress={() => router.push(`/pets/${pet.id}`)} />)}
          <Button label="Add a pet" icon="plus" variant="soft" onPress={add} />
        </>
      )}
    </>
  );
}

function PetRow({ pet, onPress }: { pet: Pet; onPress: () => void }) {
  const { colors } = useTheme();
  const about = describePet(pet, today());
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${pet.name}, ${about}`}
      onPress={onPress}
      style={({ pressed }) => [styles.pet, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}
    >
      <PetPhoto pet={pet} size={64} />
      <View style={styles.words}>
        <Text variant="heading">{pet.name}</Text>
        <Text variant="caption" color="textMuted">{about}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  pet: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg },
  words: { flex: 1, gap: spacing.xs },
});
