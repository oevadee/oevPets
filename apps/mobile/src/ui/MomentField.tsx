import DateTimePicker from '@react-native-community/datetimepicker';
import { minTouch, spacing, Text, useTheme } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { ErrorText } from './ErrorText';

export type MomentFieldProps = {
  label: string;
  value: Date;
  onChange: (value: Date) => void;
  /** `datetime` goes up to now. `time` is any time of the day. */
  mode?: 'datetime' | 'time';
  error?: string | null;
};

/** The iPhone's picker for a day with its time, or only a time. */
export function MomentField({ label, value, onChange, mode = 'datetime', error }: MomentFieldProps) {
  const { colors, scheme } = useTheme();
  return (
    <View>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <DateTimePicker
          accessibilityLabel={label}
          mode={mode}
          display="compact"
          value={value}
          maximumDate={mode === 'datetime' ? new Date() : undefined}
          onValueChange={(_, date) => onChange(date)}
          accentColor={colors.accentText}
          themeVariant={scheme}
        />
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouch },
  label: { flex: 1 },
});
