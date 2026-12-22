'use client';

import { dayIn, type Pet } from '@oevpets/core';
import { useMedicines, useSchedules, useZoneOf } from '@oevpets/data';
import Link from 'next/link';
import { buttonClass, Card, Loading } from 'oev-design-system/web';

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
      {mine.length ? (
        <ul className="walks">
          {mine.map((medicine) => {
            const current = schedules.data!.filter((schedule) => schedule.medicineId === medicine.id && !isOver(schedule, today));
            return (
              <li key={medicine.id}>
                <Link href={`/meds/${medicine.id}`} className="walk">
                  <span>{medicine.name}</span>
                  {current.length ? current.map((schedule) => <span key={schedule.id} className="oev-note">{describeSchedule(schedule)}</span>)
                    : <span className="oev-note">Not planned now</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      <Link href={`/meds/new?pet=${pet.id}`} className={buttonClass({ variant: 'secondary' })}>Add a medicine</Link>
    </Card>
  );
}
