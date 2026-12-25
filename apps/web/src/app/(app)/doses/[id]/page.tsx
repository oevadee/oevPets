import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { EditDose } from './EditDose';

export const metadata: Metadata = { title: 'Edit dose' };

export default async function EditDosePage({ params }: PageProps<'/doses/[id]'>) {
  return <Page title="Edit dose" width="form"><EditDose id={(await params).id} /></Page>;
}
