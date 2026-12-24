import { formatGrams, lastsUntil, today, type Feeding, type Food } from '@oevpets/core';
import { loggedId, useDiscardUnsent, useFeedings, useFoods, usePlans, useUnsent, type Home } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, Chip, EmptyState, radius, Screen, SettingsCard, spacing, Text, useTheme } from 'oev-design-system/native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { momentOf } from '@/dates';
import { describeStock } from '@/food/describeStock';
import { ErrorText } from '@/ui/ErrorText';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';
import { TabHead } from '@/ui/TabHead';
import { WithHome } from '@/ui/WithHome';

export default function FoodScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <TabHead title="Food" />
      <WithHome>
        {(home) => (
          <>
            <Foods />
            <History home={home} />
          </>
        )}
      </WithHome>
    </Screen>
  );
}

function Foods() {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useFoods();
  const { data: plans = [] } = usePlans();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const add = () => router.push('/food/new');
  if (data.length === 0) {
    return <EmptyState title="No food yet" body="Add what your pets eat. Then give each pet its meals on its own page." action={{ label: 'Add a food', onPress: add }} />;
  }
  return (
    <>
      {data.map((food) => <FoodRow key={food.id} food={food} stock={describeStock(food, lastsUntil(food, plans, today()))} />)}
      <Button label="Add a food" icon="plus" variant="soft" onPress={add} />
    </>
  );
}

function FoodRow({ food, stock }: { food: Food; stock: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[food.name, food.isTreat && 'treat', stock].filter(Boolean).join(', ')}
      onPress={() => router.push(`/food/${food.id}`)}
      style={({ pressed }) => [styles.food, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.grow}>
        <Text variant="heading">{food.name}</Text>
        <Text variant="caption" color="textMuted">{stock}</Text>
      </View>
      {food.isTreat ? <Chip label="Treat" style={{ backgroundColor: colors.accentSoft }} /> : null}
    </Pressable>
  );
}

/** How many feedings the list starts with, so that it opens at once. */
const PAGE = 20;

function History({ home }: { home: Home }) {
  const { data: feedings, error, isLoadingError, refetch } = useFeedings();
  const { data: foods } = useFoods();
  const unsent = useUnsent();
  const discard = useDiscardUnsent();
  const [count, setCount] = useState(PAGE);
  if (!foods) return null; // That is said above.
  if (isLoadingError) return <Problem soft error={error} onRetry={refetch} />;
  if (!feedings) return <Loading />;
  const petName = (id: string) => home.pets.find((pet) => pet.id === id)?.name ?? 'Removed pet';
  const foodName = (id: string) => foods.find((food) => food.id === id)?.name ?? 'Removed food';
  const row = (feeding: Feeding) => (
    <FeedingRow
      feeding={feeding}
      name={petName(feeding.petId)}
      about={[foodName(feeding.foodId), formatGrams(feeding.grams), momentOf(feeding.fedAt)].join(' · ')}
      waiting={unsent.some((item) => !item.refused && loggedId(item.write) === feeding.id)}
    />
  );
  return (
    <>
      {unsent.map(({ id, write, refused }) => refused && 'feeding' in write ? (
        <SettingsCard key={id} title="Not saved" icon="exclamationmark.triangle.fill">
          {row(write.feeding)}
          <ErrorText>{refused}</ErrorText>
          <Button label="Remove from this phone" variant="danger" onPress={() => discard(id)} />
        </SettingsCard>
      ) : null)}
      {feedings.length ? (
        <SettingsCard title="Last two weeks" icon="clock.fill">
          {feedings.slice(0, count).map((feeding) => <View key={feeding.id}>{row(feeding)}</View>)}
          {feedings.length > count ? <Button label="Show more" variant="quiet" onPress={() => setCount(count + PAGE)} /> : null}
        </SettingsCard>
      ) : null}
    </>
  );
}

function FeedingRow({ feeding, name, about, waiting }: { feeding: Feeding; name: string; about: string; waiting: boolean }) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/feedings/${feeding.id}`)}
      style={({ pressed }) => [styles.feeding, { borderColor: colors.line, opacity: pressed ? 0.7 : 1 }]}
    >
      <Text>{name}</Text>
      <Text variant="caption" color="textMuted">{about}</Text>
      {waiting ? <Text variant="caption" color="accent">On this phone, waiting to be sent</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  food: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg },
  grow: { flex: 1, gap: spacing.xs },
  feeding: { gap: spacing.xs, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
