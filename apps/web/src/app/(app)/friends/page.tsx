import type { Metadata } from 'next';

import { FriendList } from './FriendList';

export const metadata: Metadata = { title: 'Friends' };

export default function FriendsPage() {
  return <FriendList />;
}
