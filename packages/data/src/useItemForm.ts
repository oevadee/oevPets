'use client';

import {
  fitDaysFor, gearFor, readItem, WASH_DAYS,
  type GearType, type Item, type ItemErrors, type ItemFields, type ItemKind,
} from '@oevpets/core';
import { useState } from 'react';

import { useSaveItem } from './index';
import type { Home } from './useWalkForm';

/** What the form of a toy, gear or bedding does, for both apps. Each draws its own boxes. */
export function useItemForm({ start, isNew, home, onSaved }: {
  start: ItemFields;
  isNew: boolean;
  home: Home;
  onSaved: (item: Item) => void;
}) {
  const save = useSaveItem(isNew);
  const [item, setItem] = useState(start);
  const [errors, setErrors] = useState<ItemErrors>({});
  const edit = (change: Partial<ItemFields>) => setItem((now) => ({ ...now, ...change }));
  const pets = home.pets.filter(({ householdId }) => householdId === item.householdId);
  const gear = gearFor(pets.filter(({ id }) => item.petIds.includes(id)));

  return {
    item,
    errors,
    edit,
    pets,
    /** What suits the chosen pets, and what it already was. */
    gear: start.gearType && !gear.includes(start.gearType) ? [...gear, start.gearType] : gear,
    setKind: (kind: ItemKind) => edit({ kind, gearType: null, washDays: WASH_DAYS[kind], fitDays: '' }),
    setGearType: (gearType: GearType) => edit({ gearType, fitDays: item.fitDays || fitDaysFor(gearType) }),
    moveTo: (householdId: string) => edit({ householdId, petIds: [] }),
    togglePet: (id: string) =>
      edit({ petIds: item.petIds.includes(id) ? item.petIds.filter((one) => one !== id) : [...item.petIds, id] }),
    submit() {
      const read = readItem(item);
      setErrors('errors' in read ? read.errors : {});
      if ('item' in read) save.mutate(read.item, { onSuccess: () => onSaved(read.item) });
    },
    saving: save.isPending,
    problem: save.error?.message,
  };
}
