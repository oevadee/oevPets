import { dayIn, describeRepeat, type Pet, type Schedule } from '@oevpets/core';
import { useMedicines, useSchedules, useZoneOf } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, SettingsCard } from 'oev-design-system/native';

import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';
import { Row, Rows } from '@/ui/Rows';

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
      <Rows>
        {medicines.data.filter(({ petId, archived }) => petId === pet.id && !archived).map((medicine) => {
          const current = schedules.data!.filter((schedule) => schedule.medicineId === medicine.id && !isOver(schedule, today));
          const lines = current.length ? current.map(describeSchedule) : ['Not planned now'];
          return <Row key={medicine.id} title={medicine.name} lines={lines} onPress={() => router.push(`/meds/${medicine.id}`)} />;
        })}
      </Rows>
      <Button variant="soft" label="Add a medicine" onPress={() => router.push({ pathname: '/meds/new', params: { petId: pet.id } })} />
    </SettingsCard>
  );
}
