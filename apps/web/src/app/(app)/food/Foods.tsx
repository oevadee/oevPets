'use client';

import { formatGrams, lastsUntil, today, type Food } from '@oevpets/core';
import { useFeedings, useFoods, usePlans, type Home } from '@oevpets/data';
import Link from 'next/link';
import { buttonClass, Card, Chip, Loading } from 'oev-design-system/web';

import { shortDay } from '@/lib/dates';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';

export function Foods() {
  return (
    <WithHome>
      {(home) => (
        <>
          <div className="row between">
            <h1 className="title">Food</h1>
            <Link href="/food/new" className={buttonClass({ variant: 'primary' })}>Add a food</Link>
          </div>
          <List />
          <History home={home} />
        </>
      )}
    </WithHome>
  );
}

function List() {
  const { data, error, isLoadingError, refetch } = useFoods();
  const { data: plans = [] } = usePlans();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  if (data.length === 0) {
    return <Card title="No food yet"><p className="oev-muted">Add what your pets eat. Then give each pet its meals on its own page.</p></Card>;
  }
  return (
    <ul className="pet-grid">
      {data.map((food) => (
        <li key={food.id}>
          <Link href={`/food/${food.id}`} className="pet-card">
            <span className="pet-words">
              <span className="oev-heading">{food.name}</span>
              <span className="oev-note">{describeStock(food, lastsUntil(food, plans, today()))}</span>
            </span>
            {food.isTreat ? <Chip label="Treat" /> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Such as `1.9 kg left, until about 4 Jan`. */
export function describeStock({ left }: Food, until: string | null): string {
  if (left === null) return 'No pack entered';
  if (left <= 0) return 'Used up, or a pack is missing here';
  return `${formatGrams(left)} left${until ? `, until about ${shortDay(until)}` : ''}`;
}

function History({ home }: { home: Home }) {
  const { data: feedings } = useFeedings();
  const { data: foods = [] } = useFoods();
  if (!feedings?.length) return null;
  const petName = (id: string) => home.pets.find((pet) => pet.id === id)?.name ?? 'Removed pet';
  const foodName = (id: string) => foods.find((food) => food.id === id)?.name ?? 'Removed food';
  return (
    <Card title="Last two weeks">
      <ul className="walks">
        {feedings.map((feeding) => (
          <li key={feeding.id}>
            <Link href={`/feedings/${feeding.id}`} className="walk">
              <span>{petName(feeding.petId)}</span>
              <span className="oev-note">
                {foodName(feeding.foodId)} · {formatGrams(feeding.grams)} ·{' '}
                {new Date(feeding.fedAt).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
