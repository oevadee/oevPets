import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { EditSchedule } from './EditSchedule';

export const metadata: Metadata = { title: 'Schedule' };

export default async function SchedulePage({ params, searchParams }: PageProps<'/meds/[id]/schedule'>) {
  const { old } = await searchParams;
  return <FormPage><EditSchedule id={(await params).id} old={old ? String(old) : null} /></FormPage>;
}
