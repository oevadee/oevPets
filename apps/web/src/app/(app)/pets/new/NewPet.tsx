'use client';

import { newPet, type Household } from '@oevpets/core';
import { useData } from '@oevpets/data';
import { useState } from 'react';

import { PetForm } from '@/ui/PetForm';
import { WithHome } from '@/ui/WithHome';

export function NewPet() {
  return <WithHome>{({ households }) => <Form households={households} first={households[0]} />}</WithHome>;
}

function Form({ households, first }: { households: Household[]; first: Household }) {
  const { newId } = useData();
  const [empty] = useState(() => newPet(newId(), first.id));
  return (
    <>
      <h1 className="oev-title">Add a pet</h1>
      <PetForm start={empty} isNew households={households} />
    </>
  );
}
