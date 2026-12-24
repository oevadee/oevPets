import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { NewThing } from './NewThing';

export const metadata: Metadata = { title: 'Add a thing' };

export default async function NewThingPage({ searchParams }: PageProps<'/things/new'>) {
  return <FormPage><NewThing petId={String((await searchParams).pet)} /></FormPage>;
}
