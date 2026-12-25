import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { NewDose } from './NewDose';

export const metadata: Metadata = { title: 'Log a dose' };

export default async function NewDosePage({ searchParams }: PageProps<'/doses/new'>) {
  const { medicine, schedule, day, time } = await searchParams;
  return <Page title="Log a dose" width="form"><NewDose medicineId={String(medicine)} scheduleId={String(schedule)} planned={day && time ? { day: String(day), time: String(time) } : null} /></Page>;
}
