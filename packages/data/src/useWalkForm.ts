'use client';

import {
  hasModule, readWalk,
  type Household, type Pet, type WalkErrors, type WalkFields, type WalkPet,
} from '@oevpets/core';
import { useState } from 'react';

import { useWriteWalk } from './index';

export type Home = { households: [Household, ...Household[]]; pets: Pet[] };

/** What the walk form does, for both apps. Each draws its own boxes. */
export function useWalkForm({ start, isNew, home, onSaved }: {
  start: WalkFields;
  isNew: boolean;
  home: Home;
  onSaved: () => void;
}) {
  const write = useWriteWalk();
  const [walk, setWalk] = useState(start);
  const [errors, setErrors] = useState<WalkErrors>({});
  const edit = (change: Partial<WalkFields>) => setWalk((now) => ({ ...now, ...change }));
  const household = home.households.find(({ id }) => id === walk.householdId) ?? home.households[0];

  return {
    walk,
    errors,
    edit,
    people: household.people,
    /** Those that go for walks, and those that went on this one before that was switched off. */
    pets: home.pets.filter(
      (pet) => pet.householdId === walk.householdId && (hasModule(pet, 'walks') || start.pets.some(({ petId }) => petId === pet.id)),
    ),
    moveTo: (householdId: string) => edit({ householdId, pets: [], walkerId: start.walkerId }),
    togglePet: (petId: string) =>
      edit({
        pets: walk.pets.some((pet) => pet.petId === petId)
          ? walk.pets.filter((pet) => pet.petId !== petId)
          : [...walk.pets, { petId, pee: false, poop: false }],
      }),
    editPet: (petId: string, change: Partial<WalkPet>) =>
      edit({ pets: walk.pets.map((pet) => (pet.petId === petId ? { ...pet, ...change } : pet)) }),
    submit() {
      const read = readWalk(walk, new Date());
      setErrors('errors' in read ? read.errors : {});
      if ('walk' in read) write.mutate({ type: isNew ? 'add' : 'change', walk: read.walk }, { onSuccess: onSaved });
    },
    saving: write.isPending,
    problem: write.error?.message,
  };
}
