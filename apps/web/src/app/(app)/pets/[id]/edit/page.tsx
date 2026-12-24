import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { EditPet } from './EditPet';

export const metadata: Metadata = { title: 'Edit pet' };

export default async function EditPetPage({ params }: PageProps<'/pets/[id]/edit'>) {
  return <FormPage><EditPet id={(await params).id} /></FormPage>;
}
