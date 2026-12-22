import { dayIn, describePet, describeTotals, hasModule, ofPet, totals, walkDay, type Pet } from '@oevpets/core';
import { useDoses, useFeedings, useFoods, useMedicines, useNow, usePlans, useSchedules, useWalks, useZoneOf } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, Screen, spacing, Text } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { timeOf } from '@/dates';
import { TodayMeals } from '@/food/TodayMeals';
import { RefusedDoses } from '@/meds/RefusedDoses';
import { TodayMeds } from '@/meds/TodayMeds';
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
  const router = useRouter();
  const loads = [useWalks(), useFoods(), usePlans(), useFeedings(), useMedicines(), useSchedules(), useDoses()];
  const failed = loads.find((load) => load.isLoadingError);
  const walkers = pets.filter((pet) => hasModule(pet, 'walks'));
  return (
    <>
      {walkers.length ? <WalkTimer pets={walkers} /> : null}
      {failed ? <Problem error={failed.error!} onRetry={() => loads.forEach((load) => load.isLoadingError && void load.refetch())} />
        : loads.some((load) => !load.data) ? <Loading />
        : (
          <>
            <RefusedDoses />
            {pets.map((pet) => <PetToday key={pet.id} pet={pet} />)}
            <Button label="Log other food" icon="fork.knife" variant="soft" onPress={() => router.push('/feedings/new')} />
          </>
        )}
    </>
  );
}

function PetToday({ pet }: { pet: Pet }) {
  const zoneOf = useZoneOf();
  const { data: walks = [] } = useWalks();
  const moment = useNow();
  const now = dayIn(zoneOf(pet.householdId), moment);
  const care = (
    <>
      <TodayMeds pet={pet} now={moment} />
      <TodayMeals pet={pet} today={now} />
    </>
  );
  if (!hasModule(pet, 'walks')) return <PetRow pet={pet} lines={[describePet(pet, now)]}>{care}</PetRow>;
  const mine = ofPet(walks, pet.id).filter((walk) => walkDay(walk, zoneOf) === now);
  const last = mine[0];
  return (
    <PetRow
      pet={pet}
      lines={last
        ? [describeTotals(totals(mine)), `Last one at ${timeOf(last.startedAt)}`]
        : ['No walk yet']}
    >
      {care}
    </PetRow>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
