'use client';

import { newPet, type Household } from '@oevpets/core';
import { useData, useHouseholds } from '@oevpets/data';
import { Loading } from 'oev-design-system/web';
import { useState } from 'react';

import { HouseholdStart } from '@/ui/HouseholdStart';
import { PetForm } from '@/ui/PetForm';
import { Problem } from '@/ui/Problem';

export function NewPet() {
  const { data, error, isLoadingError, refetch } = useHouseholds();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  if (!data[0]) return <HouseholdStart />;
  return <Form households={data} first={data[0]} />;
}

function Form({ households, first }: { households: Household[]; first: Household }) {
  const { newId } = useData();
  const [empty] = useState(() => newPet(newId(), first.id));
  return (
    <>
      <h1 className="title">Add a pet</h1>
      <PetForm start={empty} isNew households={households} />
    </>
  );
}
