import { hasModule, newWalk, walkFields } from '@oevpets/core';
import { useData, type Home } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { NoPets } from '@/ui/NoPets';
import { WithHome } from '@/ui/WithHome';
import { readCurrentWalk, saveCurrentWalk } from '@/walks/currentWalk';
import { WalkForm } from '@/walks/WalkForm';

export default function NewWalkScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <WithHome>{(home) => (home.pets.some((pet) => hasModule(pet, 'walks')) ? <Form home={home} /> : <NoPets />)}</WithHome>
    </Screen>
  );
}

/** The walk that the timer has just measured, or one of half an hour that ended now. */
function Form({ home }: { home: Home }) {
  const router = useRouter();
  const { newId, profile } = useData();
  const { timer } = useLocalSearchParams<{ timer?: string }>();
  const [start] = useState(() => {
    const current = timer ? readCurrentWalk(profile.userId) : null;
    const now = Date.now();
    const walk = { id: newId(), walkerId: profile.userId, endedAt: new Date(now).toISOString() };
    if (current) return walkFields(newWalk({ ...walk, startedAt: current.startedAt, householdId: current.householdId }, current.petIds));
    const walkers = home.pets.filter((pet) => hasModule(pet, 'walks'));
    const { householdId } = walkers[0]!;
    const [only, ...others] = walkers.filter((pet) => pet.householdId === householdId);
    return walkFields(newWalk(
      { ...walk, startedAt: new Date(now - 30 * 60_000).toISOString(), householdId },
      others.length === 0 ? [only!.id] : [],
    ));
  });

  function saved() {
    if (timer) saveCurrentWalk(profile.userId, null);
    router.back();
  }
  return <WalkForm start={start} isNew home={home} onSaved={saved} />;
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
