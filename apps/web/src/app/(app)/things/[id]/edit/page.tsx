import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { EditThing } from './EditThing';

export const metadata: Metadata = { title: 'Edit' };

export default async function EditThingPage({ params }: PageProps<'/things/[id]/edit'>) {
  return <FormPage><EditThing id={(await params).id} /></FormPage>;
}
