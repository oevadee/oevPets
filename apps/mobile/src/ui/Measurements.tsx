import {
  formatMeasurement, measurementName, measurementUnit, parseMeasurement, speciesOf, today,
  type Measurement, type MeasurementKind, type Pet,
} from '@oevpets/core';
import { useData, useDeleteMeasurement, useMeasure, useMeasurements } from '@oevpets/data';
import { Button, Segmented, SettingsCard, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { Alert } from 'react-native';

import { DayField } from './DayField';
import { ErrorText } from './ErrorText';
import { Field } from './Field';
import { Loading } from './Loading';
import { Problem } from './Problem';
import { Row, Rows } from './Rows';

export function Measurements({ pet }: { pet: Pet }) {
  const kinds = speciesOf(pet).measurements;
  const [kind, setKind] = useState<MeasurementKind>(kinds[0]!);
  const { data, error, isLoadingError, refetch } = useMeasurements(pet.id);
  const remove = useDeleteMeasurement(pet.id);
  if (isLoadingError) return <Problem soft error={error} onRetry={refetch} />;
  const shown = data?.filter((one) => one.kind === kind);
  const dayOf = ({ measuredOn }: Measurement) => new Date(`${measuredOn}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' });

  const ask = (one: Measurement) =>
    Alert.alert(`Delete ${formatMeasurement(kind, one.value)}?`, `The ${measurementName(kind).toLowerCase()} of ${dayOf(one)} is deleted for good.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(one.id) },
    ]);

  return (
    <SettingsCard title="Measurements" icon="ruler.fill">
      {kinds.length > 1 ? (
        <Segmented label="Measurement" value={kind} onChange={setKind} options={kinds.map((value) => ({ value, label: measurementName(value) }))} />
      ) : null}
      <MeasureForm key={kind} pet={pet} kind={kind} />
      {!shown ? <Loading /> : shown.length === 0 ? <Text color="textMuted">Nothing here yet.</Text> : (
        <Rows>
          {shown.map((one) => (
            <Row key={one.id} title={formatMeasurement(kind, one.value)} lines={[dayOf(one)]}>
              <Button
                variant="danger"
                label="Delete"
                accessibilityLabel={`Delete ${formatMeasurement(kind, one.value)}`}
                disabled={remove.isPending}
                onPress={() => ask(one)}
              />
            </Row>
          ))}
        </Rows>
      )}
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
