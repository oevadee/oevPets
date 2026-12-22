import { newItem } from '@oevpets/core';
import { useData, type Home } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ItemForm } from '@/things/ItemForm';
import { WithHome } from '@/ui/WithHome';

export default function NewThingScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <WithHome>{(home) => <Form home={home} />}</WithHome>
    </Screen>
  );
}

/** For the pet whose page it was opened from, or the only one there is. */
function Form({ home }: { home: Home }) {
  const router = useRouter();
  const { petId } = useLocalSearchParams<{ petId?: string }>();
  const { newId } = useData();
  const [start] = useState(() => {
    const pet = home.pets.find(({ id }) => id === petId) ?? (home.pets.length === 1 ? home.pets[0] : undefined);
    return newItem({ id: newId(), householdId: pet?.householdId ?? home.households[0].id, kind: 'toy', petIds: pet ? [pet.id] : [] }, new Date());
  });
  return (
    <ItemForm
      start={start}
      isNew
      home={home}
      onSaved={({ id }) => {
        router.back();
        router.push(`/things/${id}`);
      }}
    />
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
