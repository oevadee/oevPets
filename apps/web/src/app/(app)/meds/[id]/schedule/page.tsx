import type { Metadata } from 'next';

import { EditSchedule } from './EditSchedule';

export const metadata: Metadata = { title: 'Schedule' };

export default async function SchedulePage({ params, searchParams }: PageProps<'/meds/[id]/schedule'>) {
  const { old } = await searchParams;
  return <EditSchedule id={(await params).id} old={old ? String(old) : null} />;
}
