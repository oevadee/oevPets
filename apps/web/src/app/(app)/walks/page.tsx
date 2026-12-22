import type { Metadata } from 'next';

import { Walks } from './Walks';

export const metadata: Metadata = { title: 'Walks' };

export default function WalksPage() {
  return <Walks />;
}
