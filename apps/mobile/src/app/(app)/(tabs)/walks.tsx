import {
  byWalker, dayIn, describeNeeds, describeTotals, formatDistance, formatMinutes, hasModule, ofPet, walkMinutes, weekly,
  type Pet, type Walk,
} from '@oevpets/core';
import { useDiscardUnsent, useUnsentWalks, useWalks, useZoneOf, type Home } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, Chip, Screen, SettingsCard, spacing, Text, useTheme } from 'oev-design-system/native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorText } from '@/ui/ErrorText';
import { Loading } from '@/ui/Loading';
import { NoPets } from '@/ui/NoPets';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';
import { WeekChart } from '@/walks/WeekChart';

export default function WalksScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <WithHome>
        {(home) => (
          <>
            <Text variant="title">Walks</Text>
            {home.pets.length === 0 ? <NoPets /> : <History home={home} />}
          </>
        )}
      </WithHome>
    </Screen>
  );
}

/** How many walks the list starts with, so that it opens at once. */
const PAGE = 20;

function History({ home }: { home: Home }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useWalks();
  const unsent = useUnsentWalks();
  const discard = useDiscardUnsent();
  const zoneOf = useZoneOf();
  const [petId, setPetId] = useState<string | null>(null);
  const [count, setCount] = useState(PAGE);
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;

  const walkers = home.pets.filter((pet) => hasModule(pet, 'walks') || ofPet(data, pet.id).length > 0);
  const walks = ofPet(data, petId);
  const people = home.households.flatMap((household) => household.people);
  const personName = (id: string | null) => people.find(({ userId }) => userId === id)?.displayName ?? 'Somebody who left';
  const row = (walk: Walk) => <WalkRow walk={walk} pets={home.pets} walker={people.length > 1 ? personName(walk.walkerId) : null} />;
  return (
    <>
      <Button label="Log a walk" icon="plus" variant="soft" onPress={() => router.push('/walks/new')} />
      {unsent.filter((item) => item.refused).map((item) => (
        <SettingsCard key={item.id} title="Not saved" icon="exclamationmark.triangle.fill">
          {row(item.write.walk)}
          <ErrorText>{item.refused}</ErrorText>
          <Button label="Remove from this phone" variant="danger" onPress={() => discard(item.id)} />
        </SettingsCard>
      ))}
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
          {byWalker(walks).map(({ walkerId, ...sum }) => (
            <View key={walkerId ?? ''}>
              <Text>{personName(walkerId)}</Text>
              <Text variant="caption" color="textMuted">{describeTotals(sum)}</Text>
            </View>
          ))}
        </SettingsCard>
      ) : null}
      <SettingsCard title="History" icon="clock.fill">
        {walks.length === 0 ? <Text color="textMuted">No walks yet.</Text> : null}
        {walks.slice(0, count).map((walk) => (
          <View key={walk.id}>
            {row(walk)}
            {unsent.some((item) => !item.refused && item.write.walk.id === walk.id) ? (
              <Text variant="caption" color="accent">On this phone, waiting to be sent</Text>
            ) : null}
          </View>
        ))}
        {walks.length > count ? <Button label="Show more" variant="quiet" onPress={() => setCount(count + PAGE)} /> : null}
      </SettingsCard>
    </>
  );
}

function WalkRow({ walk, pets, walker }: { walk: Walk; pets: Pet[]; walker: string | null }) {
  const router = useRouter();
  const { colors } = useTheme();
  const nameOf = (id: string) => pets.find((pet) => pet.id === id)?.name ?? 'Removed pet';
  const needs = describeNeeds(walk, nameOf);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/walks/${walk.id}`)}
      style={({ pressed }) => [styles.walk, { borderColor: colors.line, opacity: pressed ? 0.7 : 1 }]}
    >
      <Text>{walk.pets.map(({ petId }) => nameOf(petId)).join(', ')}</Text>
      <Text variant="caption" color="textMuted">
        {[
          new Date(walk.startedAt).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }),
          formatMinutes(walkMinutes(walk)),
          walk.distance && formatDistance(walk.distance),
          walker,
        ].filter(Boolean).join(' · ')}
      </Text>
      {needs ? <Text variant="caption" color="textMuted">{needs}</Text> : null}
      {walk.note ? <Text variant="caption" color="textMuted">{walk.note}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  walk: { gap: spacing.xs, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
