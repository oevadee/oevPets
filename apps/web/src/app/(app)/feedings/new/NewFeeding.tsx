'use client';

import type { FeedingFields } from '@oevpets/core';
import { useData, type Home } from '@oevpets/data';
import { useState } from 'react';

import { FeedingForm } from '@/ui/FeedingForm';
import { NoPets } from '@/ui/NoPets';
import { WithHome } from '@/ui/WithHome';

/** A treat, or anything that is no planned meal. */
export function NewFeeding() {
  return (
    <>
      <h1 className="oev-title">Log food</h1>
      <WithHome>{(home) => (home.pets.length ? <Form home={home} /> : <NoPets />)}</WithHome>
    </>
  );
}

function Form({ home }: { home: Home }) {
  const { newId, profile } = useData();
  const [start] = useState<FeedingFields>(() => ({
    id: newId(),
    householdId: home.pets.length === 1 ? home.pets[0]!.householdId : home.households[0].id,
    petId: home.pets.length === 1 ? home.pets[0]!.id : '',
    foodId: '', grams: '', fedAt: new Date().toISOString(), fedBy: profile.userId, plan: null,
  }));
  return <FeedingForm start={start} isNew home={home} />;
}
