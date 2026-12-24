import { dayIn, describeWashing, type Item } from '@oevpets/core';
import { useWashes, useZoneOf } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { minTouch, spacing, Text } from 'oev-design-system/native';
import { Pressable, StyleSheet, View } from 'react-native';

import { shortDay } from '@/dates';
import { Photo } from '@/ui/Avatar';

/** A thing with its last wash. Opens it. */
export function ItemRow({ item, note }: { item: Item; note?: string }) {
  const router = useRouter();
  const { data: washes } = useWashes();
  const zone = useZoneOf()(item.householdId);
  const washing = item.retired ? 'Put away' : washes && describeWashing(item, washes, zone, dayIn(zone, new Date()), shortDay);
  const lines = [note, washing].filter((line) => !!line);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.name, ...lines].join(', ')}
      onPress={() => router.push(`/things/${item.id}`)}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Photo of={item} size={44} />
      <View style={styles.words}>
        <Text>{item.name}</Text>
        {lines.map((line) => <Text key={line} variant="caption" color="textMuted">{line}</Text>)}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouch },
  words: { flex: 1 },
});
