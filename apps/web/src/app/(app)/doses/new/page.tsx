import type { Metadata } from 'next';

import { NewDose } from './NewDose';

export const metadata: Metadata = { title: 'Log a dose' };

export default async function NewDosePage({ searchParams }: PageProps<'/doses/new'>) {
  const { medicine, schedule, day, time } = await searchParams;
  return <NewDose medicineId={String(medicine)} scheduleId={String(schedule)} planned={day && time ? { day: String(day), time: String(time) } : null} />;
}
