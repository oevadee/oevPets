import { spacing, Text, TextField, type TextFieldProps } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

export type FieldProps = TextFieldProps & {
  label: string;
  /** A hint below the box. */
  note?: string | null;
  /** What is wrong, in place of the note. */
  error?: string | null;
};

/** A text box with its label, as `TextField` has on the web. */
export function Field({ label, note, error, ...props }: FieldProps) {
  const below = error || note;
  return (
    <View style={styles.field}>
      <Text variant="caption" color="textMuted">{label}</Text>
      <TextField accessibilityLabel={label} accessibilityHint={note ?? undefined} {...props} />
      {below ? (
        <Text variant="caption" color={error ? 'danger' : 'textMuted'} accessibilityRole={error ? 'alert' : undefined}>
          {below}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: spacing.xs } });
