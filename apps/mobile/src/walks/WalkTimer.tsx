import type { Pet } from '@oevpets/core';
import { useData } from '@oevpets/data';
import { useFocusEffect, useRouter } from 'expo-router';
import { Button, Chip, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useCurrentWalk, type CurrentWalk } from './currentWalk';

/** Starts a walk, and shows how long it has been going on. `pets` are those that go for walks. */
export function WalkTimer({ pets }: { pets: Pet[] }) {
  const router = useRouter();
  const { profile } = useData();
  const { walk, change, reload } = useCurrentWalk(profile.userId);
  useFocusEffect(reload);
  if (!walk) return <Start pets={pets} onStart={change} />;

  const names = pets.filter(({ id }) => walk.petIds.includes(id)).map(({ name }) => name);
  const discard = () =>
    Alert.alert('Discard this walk?', 'It will not be saved.', [
      { text: 'Keep walking', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => change(null) },
    ]);
  return (
    <SettingsCard title={names.length ? `Walking with ${names.join(', ')}` : 'Walking'} icon="figure.walk">
      <Elapsed since={walk.startedAt} />
      <Button label="Finish walk" icon="flag.checkered" onPress={() => router.push('/walks/new?timer=1')} />
      <Button label="Discard" variant="danger" onPress={discard} />
    </SettingsCard>
  );
}

function Start({ pets, onStart }: { pets: Pet[]; onStart: (walk: CurrentWalk) => void }) {
  const router = useRouter();
  const [chosen, setChosen] = useState(() => (pets.length === 1 ? [pets[0]!.id] : []));
  const going = pets.filter(({ id }) => chosen.includes(id));

  function toggle(pet: Pet) {
    if (chosen.includes(pet.id)) return setChosen(chosen.filter((id) => id !== pet.id));
    // One walk is of one household.
    setChosen([...going.filter(({ householdId }) => householdId === pet.householdId).map(({ id }) => id), pet.id]);
  }

  return (
    <SettingsCard title="Walk" icon="figure.walk">
      {pets.length > 1 ? (
        <>
          <Text variant="caption" color="textMuted">Who goes</Text>
          <View style={styles.chips}>
            {pets.map((pet) => <Chip key={pet.id} label={pet.name} selected={chosen.includes(pet.id)} onPress={() => toggle(pet)} />)}
          </View>
        </>
      ) : null}
      <Button
        label="Start walk"
        icon="play.fill"
        disabled={going.length === 0}
        onPress={() => onStart({ startedAt: new Date().toISOString(), householdId: going[0]!.householdId, petIds: going.map(({ id }) => id) })}
      />
      <Button label="Log an earlier walk" variant="quiet" onPress={() => router.push('/walks/new')} />
    </SettingsCard>
  );
}

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - Date.parse(since)) / 1000));
  const two = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  return (
    <Text variant="title" style={styles.elapsed}>
      {hours > 0 ? `${hours}:` : ''}{two(Math.floor(seconds / 60) % 60)}:{two(seconds % 60)}
    </Text>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  elapsed: { fontVariant: ['tabular-nums'] },
});
