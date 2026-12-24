import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { NewWalk } from './NewWalk';

export const metadata: Metadata = { title: 'Log a walk' };

export default function NewWalkPage() {
  return <FormPage><NewWalk /></FormPage>;
}
