'use client';

import type { Pet } from '@oevpets/core';
import { usePhotoUrl } from '@oevpets/data';
import { Avatar } from 'oev-design-system/web';

export function PetPhoto({ pet, size }: { pet: Pet; size: number }) {
  return <Avatar name={pet.name} seed={pet.id} url={usePhotoUrl(pet.photoPath)} size={size} className="pet-photo" />;
}
