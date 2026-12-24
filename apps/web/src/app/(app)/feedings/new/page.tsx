import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { NewFeeding } from './NewFeeding';

export const metadata: Metadata = { title: 'Log food' };

export default function NewFeedingPage() {
  return <FormPage><NewFeeding /></FormPage>;
}
