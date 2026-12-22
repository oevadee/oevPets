import { dayIn, describePet, describeTotals, hasModule, ofPet, totals, walkDay, type Pet, type Walk } from '@oevpets/core';
import { useWalks, useZoneOf } from '@oevpets/data';
import { Screen, spacing, Text } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { Loading } from '@/ui/Loading';
import { NoPets } from '@/ui/NoPets';
import { PetRow } from '@/ui/PetRow';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';
import { WalkTimer } from '@/walks/WalkTimer';

/** What every pet had today, and the walk that is going on. */
export default function TodayScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <WithHome>
        {({ pets }) => (
          <>
            <Text variant="title">Today</Text>
            {pets.length === 0 ? <NoPets /> : <Pets pets={pets} />}
          </>
        )}
      </WithHome>
    </Screen>
  );
}

function Pets({ pets }: { pets: Pet[] }) {
  const { data: walks, error, isLoadingError, refetch } = useWalks();
  const walkers = pets.filter((pet) => hasModule(pet, 'walks'));
  return (
    <>
      {walkers.length ? <WalkTimer pets={walkers} /> : null}
      {isLoadingError ? <Problem error={error} onRetry={refetch} /> : !walks ? <Loading /> : (
        pets.map((pet) => <PetToday key={pet.id} pet={pet} walks={walks} />)
      )}
    </>
  );
}

function PetToday({ pet, walks }: { pet: Pet; walks: Walk[] }) {
  const zoneOf = useZoneOf();
  const now = dayIn(zoneOf(pet.householdId), new Date());
  if (!hasModule(pet, 'walks')) return <PetRow pet={pet} lines={[describePet(pet, now)]} />;
  const mine = ofPet(walks, pet.id).filter((walk) => walkDay(walk, zoneOf) === now);
  const last = mine[0];
  return (
    <PetRow
      pet={pet}
      lines={last
        ? [describeTotals(totals(mine)), `Last one at ${new Date(last.startedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`]
        : ['No walk yet']}
    />
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
