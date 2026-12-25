'use client';

import type { Profile } from '@oevpets/core';
import { useData } from '@oevpets/data';
import { Avatar, type Person } from 'oev-design-system/web';

/** As the parts of the design system know a person. */
export const asPerson = ({ userId, displayName, username, pictureUrl }: Profile): Person =>
  ({ id: userId, name: displayName, username, pictureUrl });

/** Of anybody. The own one follows the profile, so that a new picture shows everywhere at once. */
export function PersonAvatar({ of, size }: { of: Pick<Profile, 'userId' | 'displayName' | 'pictureUrl'>; size?: number }) {
  const { profile } = useData();
  const { userId, displayName, pictureUrl } = of.userId === profile.userId ? profile : of;
  return <Avatar name={displayName} seed={userId} url={pictureUrl} size={size} />;
}
