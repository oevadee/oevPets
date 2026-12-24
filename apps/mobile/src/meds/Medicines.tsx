import { dayIn, describeRepeat, type Pet, type Schedule } from '@oevpets/core';
import { useMedicines, useSchedules, useZoneOf } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, minTouch, SettingsCard, Text } from 'oev-design-system/native';
import { Pressable, StyleSheet } from 'react-native';

import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

export const isOver = ({ startsOn, endsOn }: Schedule, today: string) => endsOn !== null && (endsOn < today || endsOn < startsOn);
export const describeSchedule = (schedule: Schedule) => `${schedule.dose} · ${describeRepeat(schedule)}`;

/** What this pet is given. */
export function Medicines({ pet }: { pet: Pet }) {
  const router = useRouter();
  const medicines = useMedicines();
  const schedules = useSchedules();
  const today = dayIn(useZoneOf()(pet.householdId), new Date());
  const failed = medicines.isLoadingError ? medicines : schedules.isLoadingError ? schedules : null;
  if (failed) return <Problem soft error={failed.error!} onRetry={failed.refetch} />;
  if (!medicines.data || !schedules.data) return <Loading />;
  return (
    <SettingsCard title="Medicines" icon="pills.fill">
      {medicines.data.filter(({ petId, archived }) => petId === pet.id && !archived).map((medicine) => {
        const current = schedules.data!.filter((schedule) => schedule.medicineId === medicine.id && !isOver(schedule, today));
        const lines = current.length ? current.map(describeSchedule) : ['Not planned now'];
        return (
          <Pressable
            key={medicine.id}
            accessibilityRole="button"
            accessibilityLabel={[medicine.name, ...lines].join(', ')}
            onPress={() => router.push(`/meds/${medicine.id}`)}
            style={({ pressed }) => [styles.medicine, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Text>{medicine.name}</Text>
            {lines.map((line, index) => <Text key={index} variant="caption" color="textMuted">{line}</Text>)}
          </Pressable>
        );
      })}
      <Button variant="soft" label="Add a medicine" onPress={() => router.push({ pathname: '/meds/new', params: { petId: pet.id } })} />
    </SettingsCard>
  );
}

const styles = StyleSheet.create({ medicine: { minHeight: minTouch, justifyContent: 'center' } });
