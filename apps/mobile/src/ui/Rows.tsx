import { minTouch, spacing, Text, useTheme } from 'oev-design-system/native';
import { Children, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

/** The rows of a card, with a hairline between them. */
export function Rows({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children);
  if (rows.length === 0) return null; // Or the card has a gap for nothing.
  return (
    <View>
      {rows.map((row, index) => (
        <View key={isValidElement(row) ? row.key : index} style={index > 0 && [styles.next, { borderColor: colors.line }]}>{row}</View>
      ))}
    </View>
  );
}

export type RowProps = {
  title: string;
  /** Muted, below the title. Join the details of one line with ` · `. */
  lines?: (string | false | null | undefined)[];
  /** A picture before the words. */
  picture?: ReactNode;
  /** Opens what the row is about. */
  onPress?: () => void;
  /** What VoiceOver says, when that is not the title and the lines. */
  label?: string;
  /** Buttons after the words, for a row that opens nothing. */
  children?: ReactNode;
};

export function Row({ title, lines = [], picture, onPress, label, children }: RowProps) {
  const shown = lines.filter((line) => !!line);
  const content = (
    <>
      {picture}
      <View style={styles.words}>
        <Text>{title}</Text>
        {shown.map((line, index) => <Text key={index} variant="caption" color="textMuted">{line}</Text>)}
      </View>
      {children}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? [title, ...shown].join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  next: { marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouch },
  words: { flex: 1, gap: spacing.xs },
});
