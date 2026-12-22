import { newPet, type Household } from '@oevpets/core';
import { useData } from '@oevpets/data';
import { Screen, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { PetForm } from '@/ui/PetForm';
import { WithHome } from '@/ui/WithHome';

export default function NewPetScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <WithHome>{({ households }) => <Form households={households} first={households[0]} />}</WithHome>
    </Screen>
  );
}

function Form({ households, first }: { households: Household[]; first: Household }) {
  const { newId } = useData();
  const [empty] = useState(() => newPet(newId(), first.id));
  return <PetForm start={empty} isNew households={households} />;
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
