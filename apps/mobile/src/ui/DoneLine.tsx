import { Image } from 'expo-image';
import { spacing, Text, useTheme } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

/** Something that was done today, in one small line with a check mark. */
export function DoneLine({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.line}>
      <Image source="sf:checkmark" tintColor={colors.accentText} style={styles.icon} accessible={false} />
      <Text variant="caption" color="accent" style={styles.words}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  icon: { width: 13, height: 13 },
  words: { flexShrink: 1 },
});
