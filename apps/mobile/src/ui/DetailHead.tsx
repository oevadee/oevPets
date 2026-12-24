import { spacing, Text } from 'oev-design-system/native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/** The top of a screen about one thing: its picture, its name and one muted line. `children` are buttons below. */
export function DetailHead({ picture, title, line, children }: {
  picture?: ReactNode;
  title: string;
  line?: string | null;
  children?: ReactNode;
}) {
  return (
    <View style={styles.head}>
      {picture}
      <Text variant="title" style={styles.centered}>{title}</Text>
      {line ? <Text color="textMuted" style={styles.centered}>{line}</Text> : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: spacing.sm },
  centered: { textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
});
