import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { EditWalk } from './EditWalk';

export const metadata: Metadata = { title: 'Edit walk' };

export default async function EditWalkPage({ params }: PageProps<'/walks/[id]'>) {
  return <Page title="Edit walk" width="form"><EditWalk id={(await params).id} /></Page>;
}
