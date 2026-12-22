import type { Metadata } from 'next';

import { EditDose } from './EditDose';

export const metadata: Metadata = { title: 'Edit dose' };

export default async function EditDosePage({ params }: PageProps<'/doses/[id]'>) {
  return <EditDose id={(await params).id} />;
}
