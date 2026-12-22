import type { Metadata } from 'next';

import { Foods } from './Foods';

export const metadata: Metadata = { title: 'Food' };

export default function FoodPage() {
  return <Foods />;
}
