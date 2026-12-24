import type { Metadata } from 'next';

import { FormPage } from '@/ui/FormPage';

import { SharePost } from './SharePost';

export const metadata: Metadata = { title: 'Share with friends' };

export default async function SharePage({ searchParams }: PageProps<'/friends/share'>) {
  const { walk } = await searchParams;
  return <FormPage><SharePost walkId={typeof walk === 'string' ? walk : null} /></FormPage>;
}
