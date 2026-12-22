import type { Metadata } from 'next';

import { EditWalk } from './EditWalk';

export const metadata: Metadata = { title: 'Edit walk' };

export default async function EditWalkPage({ params }: PageProps<'/walks/[id]'>) {
  return <EditWalk id={(await params).id} />;
}
