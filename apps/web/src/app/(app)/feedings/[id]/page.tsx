import type { Metadata } from 'next';

import { EditFeeding } from './EditFeeding';

export const metadata: Metadata = { title: 'Edit feeding' };

export default async function EditFeedingPage({ params }: PageProps<'/feedings/[id]'>) {
  return <EditFeeding id={(await params).id} />;
}
