import {
  formatMeasurement, measurementName, measurementUnit, parseMeasurement, speciesOf, today,
  type MeasurementKind, type Pet,
} from '@oevpets/core';
import { useData, useDeleteMeasurement, useMeasure, useMeasurements } from '@oevpets/data';
import { Button, Segmented, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DayField } from './DayField';
import { ErrorText } from './ErrorText';
import { Field } from './Field';
import { Loading } from './Loading';
import { Problem } from './Problem';

export function Measurements({ pet }: { pet: Pet }) {
  const kinds = speciesOf(pet).measurements;
  const [kind, setKind] = useState<MeasurementKind>(kinds[0]!);
  const { data, error, isLoadingError, refetch } = useMeasurements(pet.id);
  const remove = useDeleteMeasurement(pet.id);
  if (isLoadingError) return <Problem soft error={error} onRetry={refetch} />;
  const shown = data?.filter((one) => one.kind === kind);
  return (
    <SettingsCard title="Measurements" icon="ruler.fill">
      {kinds.length > 1 ? (
        <Segmented label="Measurement" value={kind} onChange={setKind} options={kinds.map((value) => ({ value, label: measurementName(value) }))} />
      ) : null}
      <MeasureForm key={kind} pet={pet} kind={kind} />
      {!shown ? <Loading /> : shown.length === 0 ? <Text color="textMuted">Nothing here yet.</Text> : shown.map(({ id, value, measuredOn }) => (
        <View key={id} style={styles.row}>
          <View style={styles.grow}>
            <Text>{formatMeasurement(kind, value)}</Text>
            <Text variant="caption" color="textMuted">
              {new Date(`${measuredOn}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })}
            </Text>
          </View>
          <Button
            variant="danger"
            label="Delete"
            accessibilityLabel={`Delete ${formatMeasurement(kind, value)}`}
            disabled={remove.isPending}
            onPress={() => remove.mutate(id)}
          />
        </View>
      ))}
      <ErrorText>{remove.error?.message}</ErrorText>
    </SettingsCard>
  );
}

function MeasureForm({ pet, kind }: { pet: Pet; kind: MeasurementKind }) {
  const { newId } = useData();
  const measure = useMeasure(pet);
  const [text, setText] = useState('');
  const [day, setDay] = useState(today);
  const [problem, setProblem] = useState<string | null>(null);

  function submit() {
    const value = parseMeasurement(kind, text);
    if (value === null) return setProblem(`Enter a number in ${measurementUnit(kind)}, such as 12.5.`);
    setProblem(null);
    measure.mutate({ id: newId(), petId: pet.id, kind, value, measuredOn: day }, { onSuccess: () => setText('') });
  }

  return (
    <>
      <Field
        label={`${measurementName(kind)} (${measurementUnit(kind)})`}
        keyboardType="decimal-pad"
        value={text}
        onChangeText={setText}
        error={problem ?? measure.error?.message}
      />
      <DayField label="Day" value={day} onChange={setDay} />
      <Button variant="soft" label="Add" accessibilityLabel={`Add ${measurementName(kind).toLowerCase()}`} loading={measure.isPending} onPress={submit} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
});
