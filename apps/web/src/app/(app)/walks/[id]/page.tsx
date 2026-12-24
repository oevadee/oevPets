import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { EditWalk } from './EditWalk';

export const metadata: Metadata = { title: 'Edit walk' };

export default async function EditWalkPage({ params }: PageProps<'/walks/[id]'>) {
  return <FormPage><EditWalk id={(await params).id} /></FormPage>;
}
