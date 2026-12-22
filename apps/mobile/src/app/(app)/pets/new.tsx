import { newPet, type Household } from '@oevpets/core';
import { useData, useHouseholds } from '@oevpets/data';
import { Screen, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { HouseholdStart } from '@/ui/HouseholdStart';
import { Loading } from '@/ui/Loading';
import { PetForm } from '@/ui/PetForm';
import { Problem } from '@/ui/Problem';

export default function NewPetScreen() {
  const { data, error, isLoadingError, refetch } = useHouseholds();
  return (
    <Screen scroll style={styles.screen}>
      {isLoadingError ? <Problem error={error} onRetry={refetch} />
        : !data ? <Loading />
        : !data[0] ? <HouseholdStart />
        : <Form households={data} first={data[0]} />}
    </Screen>
  );
}

function Form({ households, first }: { households: Household[]; first: Household }) {
  const { newId } = useData();
  const [empty] = useState(() => newPet(newId(), first.id));
  return <PetForm start={empty} isNew households={households} />;
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
