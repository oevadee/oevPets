import type { Pet } from '@oevpets/core';
import { useRouter } from 'expo-router';
import { radius, spacing, Text, useTheme } from 'oev-design-system/native';
import { Pressable, StyleSheet, View } from 'react-native';

import { PetPhoto } from './Avatar';

/** A pet with something about it below its name. Opens the pet. */
export function PetRow({ pet, lines }: { pet: Pet; lines: string[] }) {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[pet.name, ...lines].join(', ')}
      onPress={() => router.push(`/pets/${pet.id}`)}
      style={({ pressed }) => [styles.pet, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}
    >
      <PetPhoto pet={pet} size={64} />
      <View style={styles.words}>
        <Text variant="heading">{pet.name}</Text>
        {lines.map((line) => <Text key={line} variant="caption" color="textMuted">{line}</Text>)}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pet: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg },
  words: { flex: 1, gap: spacing.xs },
});
