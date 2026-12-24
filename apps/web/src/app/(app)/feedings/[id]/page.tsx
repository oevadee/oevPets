import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { EditFeeding } from './EditFeeding';

export const metadata: Metadata = { title: 'Edit feeding' };

export default async function EditFeedingPage({ params }: PageProps<'/feedings/[id]'>) {
  return <FormPage><EditFeeding id={(await params).id} /></FormPage>;
}
