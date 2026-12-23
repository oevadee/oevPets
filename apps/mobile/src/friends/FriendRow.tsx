import type { Friend } from '@oevpets/core';
import { useRouter } from 'expo-router';
import { minTouch, spacing, Text } from 'oev-design-system/native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/ui/Avatar';

/** Opens the person. */
export function FriendRow({ person, note }: { person: Friend; note?: string }) {
  const router = useRouter();
  const below = [`@${person.username}`, note].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${person.displayName}, ${below}`}
      onPress={() => router.push(`/friends/${person.userId}`)}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Avatar name={person.displayName} seed={person.userId} />
      <View style={styles.words}>
        <Text>{person.displayName}</Text>
        <Text variant="caption" color="textMuted">{below}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouch },
  words: { flex: 1 },
});
