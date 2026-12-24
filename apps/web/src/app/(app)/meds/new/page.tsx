import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { NewMedicine } from './NewMedicine';

export const metadata: Metadata = { title: 'Add a medicine' };

export default async function NewMedicinePage({ searchParams }: PageProps<'/meds/new'>) {
  return <FormPage><NewMedicine petId={String((await searchParams).pet)} /></FormPage>;
}
