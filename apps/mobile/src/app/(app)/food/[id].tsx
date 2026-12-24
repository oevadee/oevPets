import { lastsUntil, parseGrams, today, type Food, type StockKind } from '@oevpets/core';
import { useAddStock, useArchiveFood, useFoods, usePlans } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, EmptyState, Screen, Segmented, SettingsCard, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';

import { describeStock } from '@/food/describeStock';
import { FoodForm } from '@/food/FoodForm';
import { DetailHead } from '@/ui/DetailHead';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

export default function FoodDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isLoadingError, refetch } = useFoods();
  const food = data?.find((one) => one.id === id);
  return (
    <Screen scroll style={styles.screen}>
      {isLoadingError ? <Problem error={error} onRetry={refetch} />
        : !data ? <Loading />
        : !food ? <EmptyState title="This food is not here" body="It may have been removed." action={{ label: 'All food', onPress: () => router.dismissTo('/food') }} />
        : <Details food={food} />}
    </Screen>
  );
}

function Details({ food }: { food: Food }) {
  const router = useRouter();
  const { data: plans = [] } = usePlans();
  const archive = useArchiveFood(() => router.dismissTo('/food'));

  const ask = () =>
    Alert.alert(`Remove ${food.name}?`, 'Meals with it end for every pet. What was fed stays in the history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => archive.mutate(food.id) },
    ]);

  return (
    <>
      <DetailHead title={food.name} line={[food.isTreat && 'Treat', describeStock(food, lastsUntil(food, plans, today()))].filter(Boolean).join(' · ')} />
      <Stock food={food} />
      <SettingsCard title="Details" icon="pencil">
        <FoodForm start={food} />
      </SettingsCard>
      <Button variant="danger" label="Remove food" loading={archive.isPending} onPress={ask} />
      <ErrorText>{archive.error?.message}</ErrorText>
    </>
  );
}

const KINDS: { value: StockKind; label: string }[] = [
  { value: 'pack', label: 'New pack' },
  { value: 'count', label: 'Correct it' },
];

function Stock({ food }: { food: Food }) {
  const add = useAddStock(food);
  const [kind, setKind] = useState<StockKind>('pack');
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  function submit() {
    const grams = parseGrams(text, { min: kind === 'pack' ? 1 : 0, max: 100_000 });
    setProblem(grams === null ? 'Enter whole grams, up to 100000.' : null);
    if (grams !== null) add.mutate({ kind, grams }, { onSuccess: () => setText('') });
  }

  return (
    <SettingsCard title="Stock" icon="shippingbox.fill">
      <Segmented label="What to enter" value={kind} onChange={setKind} options={KINDS} />
      <Field
        label={kind === 'pack' ? 'Grams in the pack' : 'Grams that are left'}
        keyboardType="number-pad"
        value={text}
        onChangeText={setText}
        note={kind === 'pack' ? 'Added to what is left. 1 kg is 1000 grams.' : 'Replaces what is left.'}
        error={problem ?? add.error?.message}
      />
      <Button variant="soft" label={kind === 'pack' ? 'Add pack' : 'Correct stock'} loading={add.isPending} onPress={submit} />
    </SettingsCard>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
