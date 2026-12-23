'use client';

import {
  dayIn, describePet, describeTotals, feedAsPlanned, formatGrams, hasModule, mealsOf, ofPet, totals, walkDay,
  type Feeding, type Pet,
} from '@oevpets/core';
import {
  useData, useDoses, useFeedings, useFitChecks, useFoods, useFriends, useHouseholds, useItems, useMedicines, usePlans, useSchedules, useWalks, useWashes,
  useWriteLog, useZoneOf,
} from '@oevpets/data';
import Link from 'next/link';
import { Button, buttonClass, Loading } from 'oev-design-system/web';

import { timeOf } from '@/lib/dates';
import { TodayMeds } from '@/ui/Meds';
import { NoPets } from '@/ui/NoPets';
import { Photo } from '@/ui/Photo';
import { Problem } from '@/ui/Problem';
import { TodayUpkeep } from '@/ui/Things';
import { WithHome } from '@/ui/WithHome';

/** What every pet had today, and its meals. */
export function Today() {
  return <WithHome>{({ pets }) => <Pets pets={pets} />}</WithHome>;
}

function Pets({ pets }: { pets: Pet[] }) {
  const loads = [
    useWalks(), useFoods(), usePlans(), useFeedings(), useMedicines(), useSchedules(), useDoses(), useItems(), useWashes(), useFitChecks(),
  ];
  const failed = loads.find((load) => load.isLoadingError);
  return (
    <>
      <div className="row between">
        <h1 className="title">Today</h1>
        {pets.length ? (
          <div className="row">
            <Link href="/feedings/new" className={buttonClass({ variant: 'secondary' })}>Log food</Link>
            {pets.some((pet) => hasModule(pet, 'walks')) ? (
              <Link href="/walks/new" className={buttonClass({ variant: 'primary' })}>Log a walk</Link>
            ) : null}
          </div>
        ) : null}
      </div>
      <NewRequests />
      {pets.length === 0 ? <NoPets />
        : failed ? <Problem error={failed.error!} onRetry={() => loads.forEach((load) => load.isLoadingError && void load.refetch())} />
        : loads.some((load) => !load.data) ? <Loading />
        : (
          <>
            <ul className="pet-grid">
              {pets.map((pet) => <li key={pet.id} className="pet-today"><PetToday pet={pet} /></li>)}
            </ul>
            <TodayUpkeep pets={pets} />
          </>
        )}
    </>
  );
}

/** Somebody wants to be friends. */
function NewRequests() {
  const { data = [] } = useFriends();
  const [first, ...others] = data.filter(({ state }) => state === 'received');
  if (!first) return null;
  return (
    <Link href="/friends" className={buttonClass({ variant: 'secondary' })}>
      {others.length ? `${others.length + 1} people want to be friends` : `${first.displayName} wants to be friends`}
    </Link>
  );
}

function PetToday({ pet }: { pet: Pet }) {
  const zoneOf = useZoneOf();
  const { data: walks = [] } = useWalks();
  const now = dayIn(zoneOf(pet.householdId), new Date());
  const mine = ofPet(walks, pet.id).filter((walk) => walkDay(walk, zoneOf) === now);
  const last = mine[0];
  return (
    <>
      <Link href={`/pets/${pet.id}`} className="pet-head">
        <Photo of={pet} size={64} />
        <span className="pet-words">
          <span className="oev-heading">{pet.name}</span>
          {hasModule(pet, 'walks') ? (
            <>
              <span className="oev-note">{mine.length ? describeTotals(totals(mine)) : 'No walk yet'}</span>
              {last ? <span className="oev-note">Last one at {timeOf(last.startedAt)}</span> : null}
            </>
          ) : <span className="oev-note">{describePet(pet, now)}</span>}
        </span>
      </Link>
      <TodayMeds pet={pet} />
      <Meals pet={pet} today={now} />
    </>
  );
}

function Meals({ pet, today }: { pet: Pet; today: string }) {
  const zoneOf = useZoneOf();
  const { profile, newId } = useData();
  const { data: households = [] } = useHouseholds();
  const { data: foods = [] } = useFoods();
  const { data: plans = [] } = usePlans();
  const { data: feedings = [] } = useFeedings();
  const write = useWriteLog();
  const { meals, extras } = mealsOf(pet.id, plans, feedings, today, ({ fedAt }) => dayIn(zoneOf(pet.householdId), fedAt));
  const foodName = (id: string) => foods.find((food) => food.id === id)?.name ?? 'Removed food';
  const people = households.find(({ id }) => id === pet.householdId)?.people ?? [];

  const fedLine = (feeding: Feeding, what: string) => {
    const by = people.length > 1 && people.find(({ userId }) => userId === feeding.fedBy)?.displayName;
    return (
      <Link key={feeding.id} href={`/feedings/${feeding.id}`} className="oev-note">
        {what} {formatGrams(feeding.grams)} at {timeOf(feeding.fedAt)}{by ? ` by ${by}` : ''}
      </Link>
    );
  };

  if (meals.length + extras.length === 0) return null;
  return (
    <ul className="meals">
      {meals.map(({ plan, fed }) => (
        <li key={plan.id} className="row">
          <span className="grow">
            {plan.at} · {foodName(plan.foodId)}
            {fed.map((feeding) => fedLine(feeding, 'Fed'))}
          </span>
          {fed.length === 0 ? (
            <Button
              small
              variant="soft"
              label={`Feed ${formatGrams(plan.grams)}`}
              aria-label={`Feed ${pet.name} ${formatGrams(plan.grams)} of ${foodName(plan.foodId)}, ${plan.at}`}
              loading={write.isPending}
              onPress={() => write.mutate({
                type: 'add',
                feeding: feedAsPlanned(plan, { id: newId(), fedAt: new Date().toISOString(), fedBy: profile.userId }, today),
              })}
            />
          ) : null}
        </li>
      ))}
      {extras.map((feeding) => <li key={feeding.id}>{fedLine(feeding, foodName(feeding.foodId))}</li>)}
      {write.error ? <li role="alert" className="oev-error">{write.error.message}</li> : null}
    </ul>
  );
}
