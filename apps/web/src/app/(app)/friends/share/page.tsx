import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { SharePost } from './SharePost';

export const metadata: Metadata = { title: 'Share with friends' };

export default async function SharePage({ searchParams }: PageProps<'/friends/share'>) {
  const { walk } = await searchParams;
  return <Page title={typeof walk === 'string' ? 'Share a walk' : 'Share a photo'} width="form"><SharePost walkId={typeof walk === 'string' ? walk : null} /></Page>;
}
