'use client';

import {
  formatMeasurement, isDay, measurementName, measurementUnit, parseMeasurement, speciesOf, today,
  type MeasurementKind, type Pet,
} from '@oevpets/core';
import { useData, useDeleteMeasurement, useMeasure, useMeasurements } from '@oevpets/data';
import { Button, Card, Loading, Segmented, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { Problem } from '@/ui/Problem';

export function Measurements({ pet }: { pet: Pet }) {
  const kinds = speciesOf(pet).measurements;
  const [kind, setKind] = useState<MeasurementKind>(kinds[0]!);
  const { data, error, isLoadingError, refetch } = useMeasurements(pet.id);
  const remove = useDeleteMeasurement(pet.id);
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  const shown = data?.filter((one) => one.kind === kind);
  return (
    <Card title="Measurements">
      {kinds.length > 1 ? (
        <Segmented label="Measurement" value={kind} onChange={setKind} options={kinds.map((value) => ({ value, label: measurementName(value) }))} />
      ) : null}
      <MeasureForm key={kind} pet={pet} kind={kind} />
      {!shown ? <Loading /> : shown.length === 0 ? <p className="oev-muted">Nothing here yet.</p> : (
        <ul className="people">
          {shown.map(({ id, value, measuredOn }) => (
            <li key={id} className="row">
              <span className="grow">
                {formatMeasurement(kind, value)}
                <span className="oev-note">{new Date(`${measuredOn}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>
              </span>
              <Button small variant="danger" label="Delete" aria-label={`Delete ${formatMeasurement(kind, value)}`} disabled={remove.isPending} onPress={() => remove.mutate(id)} />
            </li>
          ))}
        </ul>
      )}
      {remove.error ? <p role="alert" className="oev-error">{remove.error.message}</p> : null}
    </Card>
  );
}

function MeasureForm({ pet, kind }: { pet: Pet; kind: MeasurementKind }) {
  const { newId } = useData();
  const measure = useMeasure(pet);
  const [text, setText] = useState('');
  const [day, setDay] = useState(today);
  const [problem, setProblem] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = parseMeasurement(kind, text);
    if (value === null) return setProblem(`Enter a number in ${measurementUnit(kind)}, such as 12.5.`);
    if (!isDay(day) || day > today()) return setProblem('Choose a day that is not in the future.');
    setProblem(null);
    measure.mutate({ id: newId(), petId: pet.id, kind, value, measuredOn: day }, { onSuccess: () => setText('') });
  }

  return (
    <form className="row end" onSubmit={submit} noValidate>
      <TextField label={`${measurementName(kind)} (${measurementUnit(kind)})`} inputMode="decimal" autoComplete="off" value={text} onChangeText={setText} />
      <TextField label="Day" type="date" max={today()} value={day} onChangeText={setDay} />
      <Button type="submit" variant="secondary" label="Add" loading={measure.isPending} />
      {problem || measure.error ? <p role="alert" className="oev-error full">{problem ?? measure.error?.message}</p> : null}
    </form>
  );
}
