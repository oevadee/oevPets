import { spacing, Text, TextField, useTheme, type TextFieldProps } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { useAnnounce } from './ErrorText';

export type FieldProps = TextFieldProps & {
  label: string;
  /** A hint below the box. */
  note?: string | null;
  /** What is wrong, in place of the note. */
  error?: string | null;
};

/** A text box with its label, as `TextField` has on the web. Its outline keeps it visible on a card too. */
export function Field({ label, note, error, style, ...props }: FieldProps) {
  const { colors } = useTheme();
  const below = error || note;
  useAnnounce(error);
  return (
    <View style={styles.field}>
      <Text variant="caption" color="textMuted">{label}</Text>
      <TextField
        accessibilityLabel={label}
        accessibilityHint={note ?? undefined}
        {...props}
        style={[styles.box, { backgroundColor: colors.background, borderColor: error ? colors.danger : colors.line }, style]}
      />
      {below ? (
        <Text variant="caption" color={error ? 'danger' : 'textMuted'} accessibilityRole={error ? 'alert' : undefined}>
          {below}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: spacing.xs }, box: { borderWidth: 1 } });
