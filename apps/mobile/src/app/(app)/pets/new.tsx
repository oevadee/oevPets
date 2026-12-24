import { newPet, type Household } from '@oevpets/core';
import { useData } from '@oevpets/data';
import { useState } from 'react';

import { ModalScreen } from '@/ui/ModalScreen';
import { PetForm } from '@/ui/PetForm';
import { WithHome } from '@/ui/WithHome';

export default function NewPetScreen() {
  return (
    <ModalScreen>
      <WithHome>{({ households }) => <Form households={households} first={households[0]} />}</WithHome>
    </ModalScreen>
  );
}

function Form({ households, first }: { households: Household[]; first: Household }) {
  const { newId } = useData();
  const [empty] = useState(() => newPet(newId(), first.id));
  return <PetForm start={empty} isNew households={households} />;
}
