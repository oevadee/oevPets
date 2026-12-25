'use client';

import { dayIn, describeWashing, fitNames, upkeepOf, type Item, type Pet } from '@oevpets/core';
import { useFitChecks, useItems, useWash, useWashes, useZoneOf } from '@oevpets/data';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, buttonClass, Card, EmptyState, Loading, Row, Rows } from 'oev-design-system/web';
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
export function ItemRow({ item, note, actions }: { item: Item; note?: string; actions?: ReactNode }) {
  const { data: washes = [] } = useWashes();
  const zone = useZoneOf()(item.householdId);
  return (
    <Row
      title={item.name}
      lines={[note, item.retired ? 'Put away' : describeWashing(item, washes, zone, dayIn(zone, new Date()), shortDay)]}
      picture={<Photo of={item} size={44} />}
      href={`/things/${item.id}`}
      actions={actions}
    />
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
            <Rows>{mine.map((item) => <ItemRow key={item.id} item={item} />)}</Rows>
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
          <Rows>
            {dirty.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                actions={<Button small variant="soft" label="Washed" aria-label={`${item.name} was washed today`} disabled={isPending} onPress={() => void wash([item], today).catch(() => {})} />}
              />
            ))}
          </Rows>
          {dirty.length > 1 ? (
            <Button variant="secondary" label={`All ${dirty.length} washed today`} loading={isPending} onPress={() => void wash(dirty, today).catch(() => {})} />
          ) : null}
          {error ? <p role="alert" className="oev-error">{error.message}</p> : null}
        </Card>
      ) : null}
      {fits.length ? (
        <Card title="Check the fit">
          <Rows>
            {fits.map(({ item, petId, last }) => (
              <ItemRow key={`${item.id} ${petId}`} item={item} note={[petName(petId), last && last !== 'good' ? fitNames[last] : null].filter(Boolean).join(' · ')} />
            ))}
          </Rows>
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
