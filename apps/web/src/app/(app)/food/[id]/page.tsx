import type { Metadata } from 'next';

import { FoodDetails } from './FoodDetails';

export const metadata: Metadata = { title: 'Food' };

export default async function FoodDetailsPage({ params }: PageProps<'/food/[id]'>) {
  return <FoodDetails id={(await params).id} />;
}
