import type { Friend } from '@oevpets/core';
import { useRouter } from 'expo-router';
import { Avatar } from 'oev-design-system/native';

import { Row } from '@/ui/Rows';

/** Opens the person. */
export function FriendRow({ person, note }: { person: Friend; note?: string }) {
  const router = useRouter();
  return (
    <Row
      title={person.displayName}
      lines={[[`@${person.username}`, note].filter(Boolean).join(' · ')]}
      picture={<Avatar name={person.displayName} seed={person.userId} url={person.pictureUrl} />}
      onPress={() => router.push(`/friends/${person.userId}`)}
    />
  );
}
