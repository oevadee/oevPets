'use client';

import {
  formatMeasurement, isDay, measurementName, measurementUnit, parseMeasurement, speciesOf, today,
  type Measurement, type MeasurementKind, type Pet,
} from '@oevpets/core';
import { useData, useDeleteMeasurement, useMeasure, useMeasurements } from '@oevpets/data';
import { Button, Card, ConfirmDialog, Loading, Segmented, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { Problem } from '@/ui/Problem';

/** Such as `4 Jan 2026`. */
const longDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' });

export function Measurements({ pet }: { pet: Pet }) {
  const kinds = speciesOf(pet).measurements;
  const [kind, setKind] = useState<MeasurementKind>(kinds[0]!);
  const { data, error, isLoadingError, refetch } = useMeasurements(pet.id);
  const remove = useDeleteMeasurement(pet.id);
  const [deleting, setDeleting] = useState<Measurement | null>(null);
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
          {shown.map((one) => (
            <li key={one.id} className="row">
              <span className="grow">
                {formatMeasurement(kind, one.value)}
                <span className="oev-note">{longDay(one.measuredOn)}</span>
              </span>
              <Button small variant="danger" label="Delete" aria-label={`Delete ${formatMeasurement(kind, one.value)}`} onPress={() => setDeleting(one)} />
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this measurement?"
        message={remove.error?.message ?? (deleting ? `${formatMeasurement(deleting.kind, deleting.value)} · ${longDay(deleting.measuredOn)}` : '')}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        onCancel={() => {
          setDeleting(null);
          remove.reset();
        }}
      />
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
      <Button type="submit" variant="secondary" label={`Add ${measurementName(kind).toLowerCase()}`} loading={measure.isPending} />
      {problem || measure.error ? <p role="alert" className="oev-error full">{problem ?? measure.error?.message}</p> : null}
    </form>
  );
}
