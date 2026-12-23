import type { Metadata } from 'next';

import { SharePost } from './SharePost';

export const metadata: Metadata = { title: 'Share with friends' };

export default async function SharePage({ searchParams }: PageProps<'/friends/share'>) {
  const { walk } = await searchParams;
  return <SharePost walkId={typeof walk === 'string' ? walk : null} />;
}
