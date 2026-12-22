import type { Dose, Medicine, Schedule } from '@oevpets/core';
import { useData } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { EmptyState, Screen, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { DoseForm } from '@/meds/DoseForm';
import { WithMedicine } from '@/meds/WithMedicine';
import { WithHome } from '@/ui/WithHome';

/** A planned dose with `day` and `time`, or one besides the plan. The schedule says how much. */
export default function NewDoseScreen() {
  const router = useRouter();
  const { medicineId, scheduleId } = useLocalSearchParams<{ medicineId: string; scheduleId: string }>();
  return (
    <Screen scroll style={styles.screen}>
      <WithMedicine id={medicineId}>
        {(medicine, schedules) => {
          const schedule = schedules.find(({ id }) => id === scheduleId);
          return schedule ? <Form medicine={medicine} schedule={schedule} />
            : <EmptyState title="This schedule is not here" body="It may have changed." action={{ label: 'Close', onPress: () => router.back() }} />;
        }}
      </WithMedicine>
    </Screen>
  );
}

function Form({ medicine, schedule }: { medicine: Medicine; schedule: Schedule }) {
  const { newId, profile } = useData();
  const { day, time } = useLocalSearchParams<{ day?: string; time?: string }>();
  const [start] = useState<Dose>(() => ({
    id: newId(), householdId: medicine.householdId, medicineId: medicine.id, dose: schedule.dose,
    slot: day && time ? { scheduleId: schedule.id, day, time } : null,
    status: 'given', at: new Date().toISOString(), givenBy: profile.userId,
  }));
  return <WithHome>{(home) => <DoseForm start={start} medicine={medicine} isNew home={home} />}</WithHome>;
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
