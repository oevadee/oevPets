'use client';

import type { Item, Pet } from '@oevpets/core';
import { usePhotoUrl } from '@oevpets/data';
import { Avatar } from 'oev-design-system/web';

/** Of a pet or a thing. */
export function Photo({ of, size }: { of: Pick<Pet | Item, 'id' | 'name' | 'photoPath'>; size: number }) {
  return <Avatar name={of.name} seed={of.id} url={usePhotoUrl(of.photoPath)} size={size} className="pet-photo" />;
}
