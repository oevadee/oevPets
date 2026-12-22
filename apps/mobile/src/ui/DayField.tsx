import { today, type Day } from '@oevpets/core';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Button, minTouch, spacing, Text, useTheme } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { ErrorText } from './ErrorText';

export type DayFieldProps = {
  label: string;
  value: Day | null;
  onChange: (day: Day) => void;
  /** For a day that may stay unknown. */
  onClear?: () => void;
  error?: string | null;
};

/** The iPhone's date picker, up to today. */
export function DayField({ label, value, onChange, onClear, error }: DayFieldProps) {
  const { colors, scheme } = useTheme();
  return (
    <View>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        {value === null ? (
          <Button variant="quiet" label="Add" accessibilityLabel={`Add ${label.toLowerCase()}`} onPress={() => onChange(today())} />
        ) : (
          <>
            <DateTimePicker
              accessibilityLabel={label}
              mode="date"
              display="compact"
              // Noon, so that no change of the clocks moves it to another day.
              value={new Date(`${value}T12:00:00`)}
              maximumDate={new Date()}
              onValueChange={(_, date) => onChange(today(date))}
              accentColor={colors.accentText}
              themeVariant={scheme}
            />
            {onClear ? <Button variant="quiet" label="Clear" accessibilityLabel={`Clear ${label.toLowerCase()}`} onPress={onClear} /> : null}
          </>
        )}
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouch },
  label: { flex: 1 },
});
