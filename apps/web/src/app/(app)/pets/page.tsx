import type { Metadata } from 'next';

import { PetList } from './PetList';

export const metadata: Metadata = { title: 'Pets' };

export default function PetsPage() {
  return <PetList />;
}
