import type { Metadata } from 'next';

import { NewThing } from './NewThing';

export const metadata: Metadata = { title: 'Add a thing' };

export default async function NewThingPage({ searchParams }: PageProps<'/things/new'>) {
  return <NewThing petId={String((await searchParams).pet)} />;
}
