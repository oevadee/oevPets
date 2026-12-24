import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { NewPet } from './NewPet';

export const metadata: Metadata = { title: 'Add a pet' };

export default function NewPetPage() {
  return <FormPage><NewPet /></FormPage>;
}
