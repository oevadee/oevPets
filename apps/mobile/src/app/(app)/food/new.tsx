import type { FoodDraft } from '@oevpets/core';
import { useData, type Home } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { FoodForm } from '@/food/FoodForm';
import { ModalScreen, useLeave } from '@/ui/ModalScreen';
import { WithHome } from '@/ui/WithHome';

export default function NewFoodScreen() {
  return (
    <ModalScreen>
      <WithHome>{({ households }) => <Form households={households} />}</WithHome>
    </ModalScreen>
  );
}

/** Goes on to the food itself, to enter its pack. */
function Form({ households }: Pick<Home, 'households'>) {
  const router = useRouter();
  const leave = useLeave();
  const { newId } = useData();
  const [empty] = useState<FoodDraft>(() => ({ id: newId(), householdId: households[0].id, name: '', isTreat: false }));
  return (
    <FoodForm
      start={empty}
      isNew
      households={households}
      onSaved={() => {
        leave(() => {
          router.back();
          router.push(`/food/${empty.id}`);
        });
      }}
    />
  );
}
