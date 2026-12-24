import type { FeedingFields } from '@oevpets/core';
import { useData, type Home } from '@oevpets/data';
import { useState } from 'react';

import { FeedingForm } from '@/food/FeedingForm';
import { ModalScreen } from '@/ui/ModalScreen';
import { NoPets } from '@/ui/NoPets';
import { WithHome } from '@/ui/WithHome';

/** A treat, or anything that is no planned meal. */
export default function NewFeedingScreen() {
  return (
    <ModalScreen>
      <WithHome>{(home) => (home.pets.length ? <Form home={home} /> : <NoPets />)}</WithHome>
    </ModalScreen>
  );
}

function Form({ home }: { home: Home }) {
  const { newId, profile } = useData();
  const [start] = useState<FeedingFields>(() => {
    const only = home.pets.length === 1 ? home.pets[0]! : null;
    return {
      id: newId(), householdId: only?.householdId ?? home.households[0].id, petId: only?.id ?? '',
      foodId: '', grams: '', fedAt: new Date().toISOString(), fedBy: profile.userId, plan: null,
    };
  });
  return <FeedingForm start={start} isNew home={home} />;
}
