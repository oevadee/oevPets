'use client';

import { hasModule, newWalk, walkFields } from '@oevpets/core';
import { useData, type Home } from '@oevpets/data';
import { useState } from 'react';

import { NoPets } from '@/ui/NoPets';
import { WalkForm } from '@/ui/WalkForm';
import { WithHome } from '@/ui/WithHome';

export function NewWalk() {
  return (
    <>
      <h1 className="oev-title">Log a walk</h1>
      <WithHome>{(home) => (home.pets.some((pet) => hasModule(pet, 'walks')) ? <Form home={home} /> : <NoPets />)}</WithHome>
    </>
  );
}

/** A walk of half an hour that has just ended. */
function Form({ home }: { home: Home }) {
  const { newId, profile } = useData();
  const [start] = useState(() => {
    const walkers = home.pets.filter((pet) => hasModule(pet, 'walks'));
    const { householdId } = walkers[0]!;
    const [only, ...others] = walkers.filter((pet) => pet.householdId === householdId);
    const now = Date.now();
    return walkFields(newWalk(
      {
        id: newId(), householdId, walkerId: profile.userId,
        startedAt: new Date(now - 30 * 60_000).toISOString(), endedAt: new Date(now).toISOString(),
      },
      others.length === 0 ? [only!.id] : [],
    ));
  });
  return <WalkForm start={start} isNew home={home} />;
}
