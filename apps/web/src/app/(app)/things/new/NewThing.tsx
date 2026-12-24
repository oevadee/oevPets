'use client';

import { newItem } from '@oevpets/core';
import { useData, type Home } from '@oevpets/data';
import { useState } from 'react';

import { ItemForm } from '@/ui/ItemForm';
import { WithHome } from '@/ui/WithHome';

export function NewThing({ petId }: { petId: string }) {
  return (
    <>
      <h1 className="oev-title">Add a thing</h1>
      <WithHome>{(home) => <Form home={home} petId={petId} />}</WithHome>
    </>
  );
}

/** For the pet whose page it was opened from, or the only one there is. */
function Form({ home, petId }: { home: Home; petId: string }) {
  const { newId } = useData();
  const [start] = useState(() => {
    const pet = home.pets.find(({ id }) => id === petId) ?? (home.pets.length === 1 ? home.pets[0] : undefined);
    return newItem({ id: newId(), householdId: pet?.householdId ?? home.households[0].id, kind: 'toy', petIds: pet ? [pet.id] : [] }, new Date());
  });
  return <ItemForm start={start} isNew home={home} />;
}
