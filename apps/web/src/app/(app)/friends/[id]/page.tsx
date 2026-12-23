import type { Metadata } from 'next';

import { FriendDetails } from './FriendDetails';

export const metadata: Metadata = { title: 'Friend' };

export default async function FriendPage({ params }: PageProps<'/friends/[id]'>) {
  return <FriendDetails id={(await params).id} />;
}
