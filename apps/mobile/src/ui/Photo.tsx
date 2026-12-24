import type { Item, Pet } from '@oevpets/core';
import { usePhotoUrl } from '@oevpets/data';
import { Avatar } from 'oev-design-system/native';

/** The picture of a pet or a thing. Its link changes every hour, so its path names it on this phone. */
export function Photo({ of, size }: { of: Pick<Pet | Item, 'id' | 'name' | 'photoPath'>; size: number }) {
  return <Avatar name={of.name} seed={of.id} url={usePhotoUrl(of.photoPath)} cacheKey={of.photoPath ?? undefined} size={size} />;
}
