import type { Medicine, Schedule } from '@oevpets/core';
import { useMedicines, useSchedules } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { EmptyState } from 'oev-design-system/native';
import type { ReactNode } from 'react';

import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

/** Loads a medicine with its schedules, and says so when there is none. */
export function WithMedicine({ id, children }: { id: string; children: (medicine: Medicine, schedules: Schedule[]) => ReactNode }) {
  const router = useRouter();
  const medicines = useMedicines();
  const schedules = useSchedules();
  const failed = medicines.isLoadingError ? medicines : schedules.isLoadingError ? schedules : null;
  if (failed) return <Problem error={failed.error!} onRetry={failed.refetch} />;
  if (!medicines.data || !schedules.data) return <Loading />;
  const medicine = medicines.data.find((one) => one.id === id);
  if (!medicine) {
    return <EmptyState title="This medicine is not here" body="It may have been removed." action={{ label: 'All pets', onPress: () => router.dismissTo('/pets') }} />;
  }
  return children(medicine, schedules.data.filter(({ medicineId }) => medicineId === id));
}
