import type { FoodDraft } from '@oevpets/core';
import { useData, type Home } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, Screen, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { FoodForm } from '@/food/FoodForm';
import { WithHome } from '@/ui/WithHome';

export default function NewFoodScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <WithHome>{({ households }) => <Form households={households} />}</WithHome>
    </Screen>
  );
}

/** Goes on to the food itself, to enter its pack. */
function Form({ households }: Pick<Home, 'households'>) {
  const router = useRouter();
  const { newId } = useData();
  const [empty] = useState<FoodDraft>(() => ({ id: newId(), householdId: households[0].id, name: '', isTreat: false }));
  return (
    <>
      <FoodForm
        start={empty}
        isNew
        households={households}
        onSaved={() => {
          router.back();
          router.push(`/food/${empty.id}`);
        }}
      />
      <Button variant="quiet" label="Cancel" onPress={() => router.back()} />
    </>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
