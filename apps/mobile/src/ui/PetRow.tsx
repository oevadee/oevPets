import type { Pet } from '@oevpets/core';
import { useRouter } from 'expo-router';
import { radius, spacing, Text, useTheme } from 'oev-design-system/native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Photo } from './Avatar';

/** A pet with something about it below its name. Opens the pet. `children` go below, on the same card. */
export function PetRow({ pet, lines, children }: { pet: Pet; lines: string[]; children?: ReactNode }) {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[pet.name, ...lines].join(', ')}
        onPress={() => router.push(`/pets/${pet.id}`)}
        style={({ pressed }) => [styles.pet, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Photo of={pet} size={64} />
        <View style={styles.words}>
          <Text variant="heading">{pet.name}</Text>
          {lines.map((line) => <Text key={line} variant="caption" color="textMuted">{line}</Text>)}
        </View>
      </Pressable>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderCurve: 'continuous' },
  pet: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1, gap: spacing.xs },
});
