import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { NewMedicine } from './NewMedicine';

export const metadata: Metadata = { title: 'Add a medicine' };

export default async function NewMedicinePage({ searchParams }: PageProps<'/meds/new'>) {
  return <Page title="Add a medicine" width="form"><NewMedicine petId={String((await searchParams).pet)} /></Page>;
}
