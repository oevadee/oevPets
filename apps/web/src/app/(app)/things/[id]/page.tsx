import type { Metadata } from 'next';

import { ThingDetails } from './ThingDetails';

export const metadata: Metadata = { title: 'Thing' };

export default async function ThingPage({ params }: PageProps<'/things/[id]'>) {
  return <ThingDetails id={(await params).id} />;
}
