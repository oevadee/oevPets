import { itemFields } from '@oevpets/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, spacing } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { ItemForm } from '@/things/ItemForm';
import { WithItem } from '@/things/WithItem';
import { WithHome } from '@/ui/WithHome';

export default function EditThingScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen scroll style={styles.screen}>
      <WithHome>
        {(home) => <WithItem id={id}>{(item) => <ItemForm start={itemFields(item)} home={home} onSaved={() => router.back()} />}</WithItem>}
      </WithHome>
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
