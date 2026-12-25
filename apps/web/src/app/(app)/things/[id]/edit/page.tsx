import type { Metadata } from 'next';

import { EditThing } from './EditThing';

export const metadata: Metadata = { title: 'Edit' };

export default async function EditThingPage({ params }: PageProps<'/things/[id]/edit'>) {
  return <EditThing id={(await params).id} />;
}
