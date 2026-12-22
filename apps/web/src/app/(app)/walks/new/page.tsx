import type { Metadata } from 'next';

import { NewWalk } from './NewWalk';

export const metadata: Metadata = { title: 'Log a walk' };

export default function NewWalkPage() {
  return <NewWalk />;
}
