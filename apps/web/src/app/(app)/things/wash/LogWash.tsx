'use client';

import { dayIn, isDay, today, upkeepOf, type Item } from '@oevpets/core';
import { useItems, useWash, useWashes, useZoneOf, type Home } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, Chip, EmptyState, Loading, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { CancelButton } from '@/ui/CancelButton';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';

export function LogWash({ itemId }: { itemId: string | null }) {
  const items = useItems();
  const washes = useWashes();
  const failed = items.isLoadingError ? items : washes.isLoadingError ? washes : null;
  return (
    <>
      <h1 className="oev-title">Log a wash</h1>
      <WithHome>
        {({ pets }) =>
          failed ? <Problem error={failed.error!} onRetry={failed.refetch} />
            : !items.data || !washes.data ? <Loading />
            : <Form items={items.data.filter(({ washable, retired }) => washable && !retired)} pets={pets} itemId={itemId} />}
      </WithHome>
    </>
  );
}

/** Starts with the thing it was opened from, or else with everything that is due. */
function Form({ items, pets, itemId }: { items: Item[]; pets: Home['pets']; itemId: string | null }) {
  const router = useRouter();
  const zoneOf = useZoneOf();
  const { data: washes = [] } = useWashes();
  const { wash, isPending, error } = useWash();
  const [chosen, setChosen] = useState<string[]>(() => itemId ? [itemId]
    : upkeepOf(items, washes, [], pets, zoneOf).washes
      .filter(({ item, due }) => due <= dayIn(zoneOf(item.householdId), new Date()))
      .map(({ item }) => item.id));
  const [day, setDay] = useState(today);
  const [tried, setTried] = useState(false);
  const wrongDay = !isDay(day) || day > today();

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (chosen.length && !wrongDay) {
      void wash(items.filter(({ id }) => chosen.includes(id)), () => day).then(() => router.replace(itemId ? `/things/${itemId}` : '/things'), () => {});
    }
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="Nothing to wash yet"
        body="Add a thing and say that it can be washed."
        action={{ label: 'Add a thing', onPress: () => router.push('/things/new') }}
      />
    );
  }
  return (
    <Card>
      <form className="stack" onSubmit={submit} noValidate>
        <fieldset className="choices">
          <legend className="oev-field-label">What was washed</legend>
          <div className="row">
            {items.map(({ id, name }) => (
              <Chip
                key={id}
                label={name}
                selected={chosen.includes(id)}
                onPress={() => setChosen(chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id])}
              />
            ))}
          </div>
          {tried && !chosen.length ? <p role="alert" className="oev-error">Choose what was washed.</p> : null}
        </fieldset>
        <TextField label="Day" type="date" max={today()} value={day} onChangeText={setDay} error={tried && wrongDay ? 'Enter a day up to today.' : undefined} />
        {error ? <p role="alert" className="oev-error">{error.message}</p> : null}
        <div className="row">
          <Button type="submit" label={chosen.length > 1 ? `Log ${chosen.length} as washed` : 'Log as washed'} loading={isPending} />
          <CancelButton form={[chosen, day]} />
        </div>
      </form>
    </Card>
  );
}
