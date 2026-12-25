'use client';

import { lastsUntil, parseGrams, today, type Food, type StockKind } from '@oevpets/core';
import { useAddStock, useArchiveFood, useFoods, usePlans } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, ConfirmDialog, EmptyState, Loading, Page, Segmented, TextField } from 'oev-design-system/web';
import { useState, type FormEvent, type ReactNode } from 'react';

import { FoodForm } from '@/ui/FoodForm';
import { Problem } from '@/ui/Problem';

import { describeStock } from '../Foods';

export function FoodDetails({ id }: { id: string }) {
  const { data } = useFoods();
  return (
    <Page title={data?.find((food) => food.id === id)?.name ?? 'Food'} back={{ href: '/food', label: 'All food' }}>
      <WithFood id={id}>{(food) => <Details food={food} />}</WithFood>
    </Page>
  );
}

function WithFood({ id, children }: { id: string; children: (food: Food) => ReactNode }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useFoods();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const food = data.find((one) => one.id === id);
  if (!food) {
    return <EmptyState title="This food is not here" body="It may have been removed." action={{ label: 'All food', onPress: () => router.replace('/food') }} />;
  }
  return children(food);
}

function Details({ food }: { food: Food }) {
  const router = useRouter();
  const archive = useArchiveFood(() => router.replace('/food'));
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Stock food={food} />
      <FoodForm start={food} />
      <Button variant="danger" label="Remove food" onPress={() => setAsking(true)} />
      <ConfirmDialog
        open={asking}
        title={`Remove ${food.name}?`}
        message={archive.error?.message ?? 'Meals with it end for every pet. What was fed stays in the history.'}
        confirmLabel="Remove"
        destructive
        loading={archive.isPending}
        onConfirm={() => archive.mutate(food.id)}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}

const KINDS: { value: StockKind; label: string }[] = [
  { value: 'pack', label: 'New pack' },
  { value: 'count', label: 'Correct it' },
];

function Stock({ food }: { food: Food }) {
  const { data: plans = [] } = usePlans();
  const add = useAddStock(food);
  const [kind, setKind] = useState<StockKind>('pack');
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const grams = parseGrams(text, { min: kind === 'pack' ? 1 : 0, max: 100_000 });
    setProblem(grams === null ? 'Enter whole grams, up to 100000.' : null);
    if (grams !== null) add.mutate({ kind, grams }, { onSuccess: () => setText('') });
  }

  return (
    <Card title="Stock">
      <p>{describeStock(food, lastsUntil(food, plans, today()))}</p>
      <form className="stack" onSubmit={submit} noValidate>
        <Segmented label="What to enter" value={kind} onChange={setKind} options={KINDS} />
        <TextField
          label={kind === 'pack' ? 'Grams in the pack' : 'Grams that are left'}
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChangeText={setText}
          note={kind === 'pack' ? 'Added to what is left. 1 kg is 1000 grams.' : 'Replaces what is left.'}
          error={problem ?? add.error?.message}
        />
        <div><Button type="submit" variant="secondary" label={kind === 'pack' ? 'Add pack' : 'Correct stock'} loading={add.isPending} /></div>
      </form>
    </Card>
  );
}
