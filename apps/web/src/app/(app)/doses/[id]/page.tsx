import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { EditDose } from './EditDose';

export const metadata: Metadata = { title: 'Edit dose' };

export default async function EditDosePage({ params }: PageProps<'/doses/[id]'>) {
  return <FormPage><EditDose id={(await params).id} /></FormPage>;
}
