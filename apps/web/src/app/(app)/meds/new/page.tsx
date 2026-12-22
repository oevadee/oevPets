import type { Metadata } from 'next';

import { NewMedicine } from './NewMedicine';

export const metadata: Metadata = { title: 'Add a medicine' };

export default async function NewMedicinePage({ searchParams }: PageProps<'/meds/new'>) {
  return <NewMedicine petId={String((await searchParams).pet)} />;
}
