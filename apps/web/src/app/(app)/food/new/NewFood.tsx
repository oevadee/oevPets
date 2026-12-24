'use client';

import type { FoodDraft } from '@oevpets/core';
import { useData, type Home } from '@oevpets/data';
import { useState } from 'react';

import { FoodForm } from '@/ui/FoodForm';
import { WithHome } from '@/ui/WithHome';

export function NewFood() {
  return (
    <>
      <h1 className="oev-title">Add a food</h1>
      <WithHome>{({ households }) => <Form households={households} />}</WithHome>
    </>
  );
}

function Form({ households }: Pick<Home, 'households'>) {
  const { newId } = useData();
  const [empty] = useState<FoodDraft>(() => ({ id: newId(), householdId: households[0].id, name: '', isTreat: false }));
  return <FoodForm start={empty} isNew households={households} />;
}
