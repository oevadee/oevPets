import type { Metadata } from 'next';

import { LogWash } from './LogWash';

export const metadata: Metadata = { title: 'Log a wash' };

export default async function LogWashPage({ searchParams }: PageProps<'/things/wash'>) {
  const { item } = await searchParams;
  return <LogWash itemId={typeof item === 'string' ? item : null} />;
}
