import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { LogWash } from './LogWash';

export const metadata: Metadata = { title: 'Log a wash' };

export default async function LogWashPage({ searchParams }: PageProps<'/things/wash'>) {
  const { item } = await searchParams;
  return <Page title="Log a wash" width="form"><LogWash itemId={typeof item === 'string' ? item : null} /></Page>;
}
