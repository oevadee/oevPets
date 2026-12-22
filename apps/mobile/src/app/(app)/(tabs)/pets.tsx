import { describePet, today } from '@oevpets/core';
import { useRouter } from 'expo-router';
import { Button, Screen, spacing, Text } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { NoPets } from '@/ui/NoPets';
import { PetRow } from '@/ui/PetRow';
import { WithHome } from '@/ui/WithHome';

export default function PetsScreen() {
  const router = useRouter();
  return (
    <Screen scroll style={styles.screen}>
      <WithHome>
        {({ pets }) => (
          <>
            <Text variant="title">Pets</Text>
            {pets.length === 0 ? <NoPets /> : (
              <>
                {pets.map((pet) => <PetRow key={pet.id} pet={pet} lines={[describePet(pet, today())]} />)}
                <Button label="Add a pet" icon="plus" variant="soft" onPress={() => router.push('/pets/new')} />
              </>
            )}
          </>
        )}
      </WithHome>
    </Screen>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
