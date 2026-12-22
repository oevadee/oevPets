'use client';

import { readFeeding, type FeedingErrors, type FeedingFields } from '@oevpets/core';
import { useState } from 'react';

import { useFoods, useWriteLog, type Home } from './index';

/** What the form for something a pet ate does, for both apps. Each draws its own boxes. */
export function useFeedingForm({ start, isNew, home, onSaved }: {
  start: FeedingFields;
  isNew: boolean;
  home: Home;
  onSaved: () => void;
}) {
  const write = useWriteLog();
  const foods = useFoods().data ?? [];
  const [feeding, setFeeding] = useState(start);
  const [errors, setErrors] = useState<FeedingErrors>({});
  const edit = (change: Partial<FeedingFields>) => setFeeding((now) => ({ ...now, ...change }));

  return {
    feeding,
    errors,
    edit,
    foods: foods.filter(({ householdId }) => householdId === feeding.householdId),
    people: home.households.find(({ id }) => id === feeding.householdId)?.people ?? [],
    choosePet(petId: string) {
      if (petId === feeding.petId) return;
      const pet = home.pets.find(({ id }) => id === petId)!;
      // A meal is planned for one pet, so for another it is something extra.
      if (pet.householdId === feeding.householdId) edit({ petId, plan: null });
      else edit({ petId, plan: null, householdId: pet.householdId, foodId: '', fedBy: start.fedBy });
    },
    submit() {
      const read = readFeeding(feeding, new Date());
      setErrors('errors' in read ? read.errors : {});
      if ('feeding' in read) write.mutate({ type: isNew ? 'add' : 'change', feeding: read.feeding }, { onSuccess: onSaved });
    },
    saving: write.isPending,
    problem: write.error?.message,
  };
}
