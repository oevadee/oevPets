'use client';

import { dayIn, describeWashing, fitNames, upkeepOf, type Item, type Pet } from '@oevpets/core';
import { useFitChecks, useItems, useWash, useWashes, useZoneOf } from '@oevpets/data';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, buttonClass, Card, EmptyState, Loading } from 'oev-design-system/web';
import type { ReactNode } from 'react';

import { shortDay } from '@/lib/dates';

import { Photo } from './Photo';
import { Problem } from './Problem';

/** Every toy, gear and bedding, once it is known when each was washed: a line about one says that. */
export function WithItems({ children }: { children: (items: Item[]) => ReactNode }) {
  const items = useItems();
  const washes = useWashes();
  const failed = items.isLoadingError ? items : washes.isLoadingError ? washes : null;
  if (failed) return <Problem error={failed.error!} onRetry={failed.refetch} />;
  if (!items.data || !washes.data) return <Loading />;
  return children(items.data);
}

/** A thing with its last wash. Opens it. Only where the washes are loaded, as in `WithItems`. */
export function ItemLink({ item, note }: { item: Item; note?: string }) {
  const { data: washes = [] } = useWashes();
  const zone = useZoneOf()(item.householdId);
  return (
    <Link href={`/things/${item.id}`} className="thing grow">
      <Photo of={item} size={44} />
      <span className="pet-words">
        <span className="block">{item.name}</span>
        {note ? <span className="oev-note block">{note}</span> : null}
        <span className="oev-note block">
          {item.retired ? 'Put away' : describeWashing(item, washes, zone, dayIn(zone, new Date()), shortDay)}
        </span>
      </span>
    </Link>
  );
}

/** The toys, gear and bedding that this pet uses. */
export function PetThings({ pet }: { pet: Pet }) {
  return (
    <WithItems>
      {(items) => {
        const mine = items.filter(({ petIds, retired }) => petIds.includes(pet.id) && !retired);
        return (
          <Card title="Toys and gear">
            {mine.length ? <ul className="people">{mine.map((item) => <li key={item.id}><ItemLink item={item} /></li>)}</ul> : null}
            <Link href={`/things/new?pet=${pet.id}`} className={buttonClass({ variant: 'secondary' })}>Add a thing</Link>
          </Card>
        );
      }}
    </WithItems>
  );
}

/** What is due for a wash or a fit check. Nothing when nothing is. Today loads all of it first. */
export function TodayUpkeep({ pets }: { pets: Pet[] }) {
  const zoneOf = useZoneOf();
  const { data: items = [] } = useItems();
  const { data: washes = [] } = useWashes();
  const { data: checks = [] } = useFitChecks();
  const { wash, isPending, error } = useWash();
  const today = (householdId: string) => dayIn(zoneOf(householdId), new Date());
  const all = upkeepOf(items, washes, checks, pets, zoneOf);
  const dirty = all.washes.filter(({ item, due }) => due <= today(item.householdId)).map(({ item }) => item);
  const fits = all.fits.filter(({ item, due }) => due <= today(item.householdId));
  const petName = (id: string) => pets.find((pet) => pet.id === id)?.name;
  return (
    <>
      {dirty.length ? (
        <Card title="To wash">
          <ul className="people">
            {dirty.map((item) => (
              <li key={item.id} className="row">
                <ItemLink item={item} />
                <Button small variant="soft" label="Washed" aria-label={`${item.name} was washed today`} disabled={isPending} onPress={() => void wash([item], today).catch(() => {})} />
              </li>
            ))}
          </ul>
          {dirty.length > 1 ? (
            <Button variant="secondary" label={`All ${dirty.length} washed today`} loading={isPending} onPress={() => void wash(dirty, today).catch(() => {})} />
          ) : null}
          {error ? <p role="alert" className="oev-error">{error.message}</p> : null}
        </Card>
      ) : null}
      {fits.length ? (
        <Card title="Check the fit">
          <ul className="people">
            {fits.map(({ item, petId, last }) => (
              <li key={`${item.id} ${petId}`}>
                <ItemLink item={item} note={[petName(petId), last && last !== 'good' ? fitNames[last] : null].filter(Boolean).join(' · ')} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}

export function WithItem({ id, children }: { id: string; children: (item: Item) => ReactNode }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useItems();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const item = data.find((one) => one.id === id);
  if (!item) return <EmptyState title="This is not here" body="It may have been removed." action={{ label: 'All things', onPress: () => router.replace('/things') }} />;
  return children(item);
}
