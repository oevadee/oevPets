import { DOSE_NOTE, type Repeat } from '@oevpets/core';
import type { ScheduleForm } from '@oevpets/data';
import { Button, Segmented, spacing } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { clockOf, fromClock } from '@/dates';
import { DayField } from '@/ui/DayField';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { MomentField } from '@/ui/MomentField';

const REPEATS: { value: Repeat; label: string }[] = [
  { value: 'days', label: 'Days' },
  { value: 'weeks', label: 'Weeks' },
  { value: 'months', label: 'Months' },
  { value: 'as_needed', label: 'As needed' },
];

/** The dose and when it is given. */
export function ScheduleFields({ form }: { form: ScheduleForm }) {
  const { fields, errors, edit } = form;
  return (
    <>
      <Field label="Dose" autoCapitalize="none" placeholder="1 tablet" value={fields.dose} onChangeText={(dose) => edit({ dose })} note={DOSE_NOTE} error={errors.dose} />
      <Segmented label="Repeats by" value={fields.repeat} onChange={(repeat) => edit({ repeat })} options={REPEATS} />
      {fields.repeat === 'as_needed' ? null : (
        <>
          <Field label={`Every how many ${fields.repeat}`} keyboardType="number-pad" value={fields.every} onChangeText={(every) => edit({ every })} error={errors.every} />
          {fields.times.map((time, index) => (
            <View key={index} style={styles.time}>
              <View style={styles.grow}>
                <MomentField label={index ? `Time ${index + 1}` : 'Time'} mode="time" value={fromClock(time)} onChange={(date) => form.setTime(index, clockOf(date))} />
              </View>
              {fields.times.length > 1 ? (
                <Button variant="quiet" label="Remove" accessibilityLabel={`Remove ${time}`} onPress={() => form.removeTime(index)} />
              ) : null}
            </View>
          ))}
          <ErrorText>{errors.times}</ErrorText>
          {fields.times.length < 8 ? <Button variant="soft" label="Add a time" onPress={form.addTime} /> : null}
        </>
      )}
      <DayField label="First day" from={form.earliest} value={fields.startsOn} onChange={(startsOn) => edit({ startsOn })} error={errors.startsOn} />
      <DayField label="Last day" from={fields.startsOn} value={fields.endsOn} onChange={(endsOn) => edit({ endsOn })} onClear={() => edit({ endsOn: null })} error={errors.endsOn} />
    </>
  );
}

const styles = StyleSheet.create({
  time: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
});
