import { useRouter } from 'expo-router';
import { IconButton, spacing, Text } from 'oev-design-system/native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/** The top of a tab: its title, and the way to Settings. `children` are buttons that go before that one. */
export function TabHead({ title, children }: { title: string; children?: ReactNode }) {
  const router = useRouter();
  return (
    <View style={styles.head}>
      <Text variant="title" style={styles.title}>{title}</Text>
      {children}
      <IconButton icon="gearshape" label="Settings" size={44} onPress={() => router.push('/settings')} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
});
