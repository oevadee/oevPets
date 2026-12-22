import type { Metadata } from 'next';

import { NewPet } from './NewPet';

export const metadata: Metadata = { title: 'Add a pet' };

export default function NewPetPage() {
  return <NewPet />;
}
