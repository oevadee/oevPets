'use client';

import { dayIn, type Pet } from '@oevpets/core';
import { useMedicines, useSchedules, useZoneOf } from '@oevpets/data';
import Link from 'next/link';
import { buttonClass, Card, Loading, Row, Rows } from 'oev-design-system/web';

import { describeSchedule, isOver } from '@/ui/Meds';
import { Problem } from '@/ui/Problem';

/** What this pet is given. */
export function Medicines({ pet }: { pet: Pet }) {
  const medicines = useMedicines();
  const schedules = useSchedules();
  const today = dayIn(useZoneOf()(pet.householdId), new Date());
  const failed = medicines.isLoadingError ? medicines : schedules.isLoadingError ? schedules : null;
  if (failed) return <Problem error={failed.error!} onRetry={failed.refetch} />;
  if (!medicines.data || !schedules.data) return <Loading />;
  const mine = medicines.data.filter(({ petId, archived }) => petId === pet.id && !archived);
  return (
    <Card title="Medicines">
      <Rows>
        {mine.map((medicine) => {
          const current = schedules.data!.filter((schedule) => schedule.medicineId === medicine.id && !isOver(schedule, today));
          return <Row key={medicine.id} title={medicine.name} lines={current.length ? current.map(describeSchedule) : ['Not planned now']} href={`/meds/${medicine.id}`} />;
        })}
      </Rows>
      <Link href={`/meds/new?pet=${pet.id}`} className={buttonClass({ variant: 'secondary' })}>Add a medicine</Link>
    </Card>
  );
}
