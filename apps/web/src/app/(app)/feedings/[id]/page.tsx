import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { EditFeeding } from './EditFeeding';

export const metadata: Metadata = { title: 'Edit feeding' };

export default async function EditFeedingPage({ params }: PageProps<'/feedings/[id]'>) {
  return <Page title="Edit feeding" width="form"><EditFeeding id={(await params).id} /></Page>;
}
