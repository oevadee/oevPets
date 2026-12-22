import { Chip, spacing, Text } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { ErrorText } from './ErrorText';

/** One choice out of any number of names. */
export function ChipGroup({ label, options, value, onChange, error }: {
  label: string;
  options: { id: string; name: string }[];
  value: string | null;
  onChange: (id: string) => void;
  error?: string | null;
}) {
  return (
    <View style={styles.group}>
      <Text variant="caption" color="textMuted">{label}</Text>
      <View style={styles.chips}>
        {options.map(({ id, name }) => <Chip key={id} label={name} selected={value === id} onPress={() => onChange(id)} />)}
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
