import type { Medicine, Schedule } from '@oevpets/core';
import { useDoses, useScheduleForm } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Text } from 'oev-design-system/native';

import { shortDay } from '@/dates';
import { ScheduleFields } from '@/meds/ScheduleFields';
import { WithMedicine } from '@/meds/WithMedicine';
import { ErrorText } from '@/ui/ErrorText';
import { Loading } from '@/ui/Loading';
import { CancelButton, ModalScreen } from '@/ui/ModalScreen';

/** One more schedule, or with `old` a new one in its place. */
export default function ScheduleScreen() {
  const { id, old } = useLocalSearchParams<{ id: string; old?: string }>();
  // When it can begin depends on what was given.
  const { data, isLoadingError } = useDoses();
  return (
    <ModalScreen>
      <WithMedicine id={id}>
        {(medicine, schedules) => (data || isLoadingError
          ? <Form medicine={medicine} old={schedules.find((schedule) => schedule.id === old) ?? null} />
          : <Loading />)}
      </WithMedicine>
    </ModalScreen>
  );
}

function Form({ medicine, old }: { medicine: Medicine; old: Schedule | null }) {
  const router = useRouter();
  const { schedule, ...form } = useScheduleForm({ medicine, old, onSaved: () => router.back() });
  return (
    <>
      <Text variant="heading">{medicine.name}</Text>
      {old ? <Text color="textMuted">{`The old schedule goes on until the day before ${shortDay(schedule.fields.startsOn)}.`}</Text> : null}
      <ScheduleFields form={schedule} />
      <ErrorText>{form.problem}</ErrorText>
      <Button label={old ? 'Change schedule' : 'Add schedule'} loading={form.saving} onPress={form.submit} />
      <CancelButton form={schedule.fields} />
    </>
  );
}
