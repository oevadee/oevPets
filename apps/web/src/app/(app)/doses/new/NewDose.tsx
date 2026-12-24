'use client';

import type { Dose, Medicine, Schedule } from '@oevpets/core';
import { useData } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { EmptyState } from 'oev-design-system/web';
import { useState } from 'react';

import { DoseForm } from '@/ui/DoseForm';
import { WithMedicine } from '@/ui/Meds';
import { WithHome } from '@/ui/WithHome';

type Planned = { day: string; time: string } | null;

/** A planned dose, or one besides the plan. The schedule says how much. */
export function NewDose({ medicineId, scheduleId, planned }: { medicineId: string; scheduleId: string; planned: Planned }) {
  const router = useRouter();
  return (
    <>
      <h1 className="oev-title">Log a dose</h1>
      <WithMedicine id={medicineId}>
        {(medicine, schedules) => {
          const schedule = schedules.find(({ id }) => id === scheduleId);
          return schedule ? <Form medicine={medicine} schedule={schedule} planned={planned} />
            : <EmptyState title="This schedule is not here" body="It may have changed." action={{ label: 'Today', onPress: () => router.replace('/') }} />;
        }}
      </WithMedicine>
    </>
  );
}

function Form({ medicine, schedule, planned }: { medicine: Medicine; schedule: Schedule; planned: Planned }) {
  const { newId, profile } = useData();
  const [start] = useState<Dose>(() => ({
    id: newId(), householdId: medicine.householdId, medicineId: medicine.id, dose: schedule.dose,
    slot: planned && { scheduleId: schedule.id, ...planned },
    status: 'given', at: new Date().toISOString(), givenBy: profile.userId,
  }));
  return <WithHome>{(home) => <DoseForm start={start} medicine={medicine} isNew home={home} />}</WithHome>;
}
