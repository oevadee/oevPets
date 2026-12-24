import type { Metadata } from 'next';

import { PetDetails } from './PetDetails';

export const metadata: Metadata = { title: 'Pet' };

export default async function PetPage({ params }: PageProps<'/pets/[id]'>) {
  return <PetDetails id={(await params).id} />;
}
