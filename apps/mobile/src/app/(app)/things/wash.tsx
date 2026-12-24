import { dayIn, today, upkeepOf, type Item } from '@oevpets/core';
import { useItems, useWash, useWashes, useZoneOf, type Home } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Chip, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DayField } from '@/ui/DayField';
import { ErrorText } from '@/ui/ErrorText';
import { Loading } from '@/ui/Loading';
import { CancelButton, ModalScreen } from '@/ui/ModalScreen';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';

export default function WashScreen() {
  const items = useItems();
  const washes = useWashes();
  const failed = items.isLoadingError ? items : washes.isLoadingError ? washes : null;
  return (
    <ModalScreen>
      <WithHome>
        {({ pets }) => (failed ? <Problem error={failed.error!} onRetry={failed.refetch} />
          : !items.data || !washes.data ? <Loading />
          : <Form items={items.data.filter(({ washable, retired }) => washable && !retired)} pets={pets} />)}
      </WithHome>
    </ModalScreen>
  );
}

/** Starts with the thing it was opened from, or else with everything that is due. */
function Form({ items, pets }: { items: Item[]; pets: Home['pets'] }) {
  const router = useRouter();
  const { itemId } = useLocalSearchParams<{ itemId?: string }>();
  const zoneOf = useZoneOf();
  const { data: washes = [] } = useWashes();
  const { wash, isPending, error } = useWash();
  const [chosen, setChosen] = useState<string[]>(() => itemId ? [itemId]
    : upkeepOf(items, washes, [], pets, zoneOf).washes
      .filter(({ item, due }) => due <= dayIn(zoneOf(item.householdId), new Date()))
      .map(({ item }) => item.id));
  const [day, setDay] = useState(today);
  const [problem, setProblem] = useState<string | null>(null);

  function submit() {
    setProblem(chosen.length ? null : 'Choose what was washed.');
    if (chosen.length) void wash(items.filter(({ id }) => chosen.includes(id)), () => day).then(() => router.back(), () => {});
  }

  return (
    <>
      <Text variant="caption" color="textMuted">What was washed</Text>
      <View style={styles.chips}>
        {items.map(({ id, name }) => (
          <Chip
            key={id}
            label={name}
            selected={chosen.includes(id)}
            onPress={() => setChosen(chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id])}
          />
        ))}
      </View>
      <ErrorText>{problem}</ErrorText>
      <DayField label="Day" value={day} onChange={setDay} />
      <ErrorText>{error?.message}</ErrorText>
      <Button label={chosen.length > 1 ? `Log ${chosen.length} as washed` : 'Log as washed'} loading={isPending} onPress={submit} />
      <CancelButton form={[chosen, day]} />
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
