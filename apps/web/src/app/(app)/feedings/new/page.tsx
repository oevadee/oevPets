import type { Metadata } from 'next';

import { NewFeeding } from './NewFeeding';

export const metadata: Metadata = { title: 'Log food' };

export default function NewFeedingPage() {
  return <NewFeeding />;
}
