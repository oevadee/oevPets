import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { NewFood } from './NewFood';

export const metadata: Metadata = { title: 'Add a food' };

export default function NewFoodPage() {
  return <FormPage><NewFood /></FormPage>;
}
