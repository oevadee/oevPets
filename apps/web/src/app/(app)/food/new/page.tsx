import type { Metadata } from 'next';

import { NewFood } from './NewFood';

export const metadata: Metadata = { title: 'Add a food' };

export default function NewFoodPage() {
  return <NewFood />;
}
