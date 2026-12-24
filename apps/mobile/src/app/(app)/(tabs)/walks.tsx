import {
  byWalker, dayIn, describeNeeds, describeTotals, formatDistance, formatMinutes, hasModule, ofPet, walkMinutes, weekly,
  type Person, type Walk,
} from '@oevpets/core';
import { loggedId, useDiscardUnsent, useUnsent, useWalks, useZoneOf, type Home } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, Chip, Screen, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { momentOf } from '@/dates';
import { ErrorText } from '@/ui/ErrorText';
import { Loading } from '@/ui/Loading';
import { NoPets } from '@/ui/NoPets';
import { Problem } from '@/ui/Problem';
import { Row, Rows } from '@/ui/Rows';
import { TabHead } from '@/ui/TabHead';
import { WithHome } from '@/ui/WithHome';
import { WeekChart } from '@/walks/WeekChart';

export default function WalksScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <TabHead title="Walks" />
      <WithHome>
        {(home) => (home.pets.length === 0 ? <NoPets /> : (
          <>
            <Refused home={home} />
            <History home={home} />
          </>
        ))}
      </WithHome>
    </Screen>
  );
}

const peopleOf = (home: Home) => home.households.flatMap((household) => household.people);
const personName = (people: Person[], id: string | null) => people.find(({ userId }) => userId === id)?.displayName ?? 'Somebody who left';

/** Walks on this phone that the server did not accept. */
function Refused({ home }: { home: Home }) {
  const unsent = useUnsent();
  const discard = useDiscardUnsent();
  return unsent.map(({ id, write, refused }) => refused && 'walk' in write ? (
    <SettingsCard key={id} title="Not saved" icon="exclamationmark.triangle.fill">
      <WalkRow walk={write.walk} home={home} />
      <ErrorText>{refused}</ErrorText>
      <Button label="Remove from this phone" variant="danger" onPress={() => discard(id)} />
    </SettingsCard>
  ) : null);
}

/** How many walks the list starts with, so that it opens at once. */
const PAGE = 20;

function History({ home }: { home: Home }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useWalks();
  const unsent = useUnsent();
  const zoneOf = useZoneOf();
  const [petId, setPetId] = useState<string | null>(null);
  const [count, setCount] = useState(PAGE);
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;

  const walkers = home.pets.filter((pet) => hasModule(pet, 'walks') || ofPet(data, pet.id).length > 0);
  const walks = ofPet(data, petId);
  const people = peopleOf(home);
  return (
    <>
      <Button label="Log a walk" icon="plus" variant="soft" onPress={() => router.push('/walks/new')} />
      {walkers.length > 1 ? (
        <View style={styles.chips}>
          <Chip label="All" selected={petId === null} onPress={() => setPetId(null)} />
          {walkers.map(({ id, name }) => <Chip key={id} label={name} selected={petId === id} onPress={() => setPetId(id)} />)}
        </View>
      ) : null}
      <SettingsCard title="Last 12 weeks" icon="chart.bar.fill">
        <WeekChart weeks={weekly(walks, zoneOf, dayIn(zoneOf(home.households[0].id), new Date()))} />
      </SettingsCard>
      {people.length > 1 && walks.length > 0 ? (
        <SettingsCard title="Who walked" icon="person.2.fill">
          <Rows>
            {byWalker(walks).map(({ walkerId, ...sum }) => <Row key={walkerId ?? ''} title={personName(people, walkerId)} lines={[describeTotals(sum)]} />)}
          </Rows>
        </SettingsCard>
      ) : null}
      <SettingsCard title="History" icon="clock.fill">
        {walks.length === 0 ? <Text color="textMuted">No walks yet.</Text> : null}
        <Rows>
          {walks.slice(0, count).map((walk) => (
            <WalkRow key={walk.id} walk={walk} home={home} waiting={unsent.some((item) => !item.refused && loggedId(item.write) === walk.id)} />
          ))}
        </Rows>
        {walks.length > count ? <Button label="Show more" variant="quiet" onPress={() => setCount(count + PAGE)} /> : null}
      </SettingsCard>
    </>
  );
}

function WalkRow({ walk, home, waiting = false }: { walk: Walk; home: Home; waiting?: boolean }) {
  const router = useRouter();
  const people = peopleOf(home);
  const nameOf = (id: string) => home.pets.find((pet) => pet.id === id)?.name ?? 'Removed pet';
  const about = [
    momentOf(walk.startedAt),
    formatMinutes(walkMinutes(walk)),
    walk.distance && formatDistance(walk.distance),
    people.length > 1 && personName(people, walk.walkerId),
  ].filter(Boolean).join(' · ');
  return (
    <Row
      title={walk.pets.map(({ petId }) => nameOf(petId)).join(', ')}
      lines={[about, describeNeeds(walk, nameOf), walk.note, waiting && 'On this phone, waiting to be sent']}
      onPress={() => router.push(`/walks/${walk.id}`)}
    />
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
