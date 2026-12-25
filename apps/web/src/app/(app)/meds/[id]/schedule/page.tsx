import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { EditSchedule } from './EditSchedule';

export const metadata: Metadata = { title: 'Schedule' };

export default async function SchedulePage({ params, searchParams }: PageProps<'/meds/[id]/schedule'>) {
  const { old } = await searchParams;
  return <Page title={old ? 'Change the schedule' : 'Add a schedule'} width="form"><EditSchedule id={(await params).id} old={old ? String(old) : null} /></Page>;
}
