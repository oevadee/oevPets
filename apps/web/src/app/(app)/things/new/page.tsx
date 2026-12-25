import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { NewThing } from './NewThing';

export const metadata: Metadata = { title: 'Add a thing' };

export default async function NewThingPage({ searchParams }: PageProps<'/things/new'>) {
  return <Page title="Add a thing" width="form"><NewThing petId={String((await searchParams).pet)} /></Page>;
}
