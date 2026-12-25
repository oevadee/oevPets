'use client';

import {
  collarHint, dayIn, describeWashing, fitDue, fitNames, gearNames, isWorn,
  type Fit, type FitCheck, type Item, type Pet, type Wash,
} from '@oevpets/core';
import {
  useCheckFit, useData, useDeleteFitCheck, useFitChecks, useItems, usePets, useRetireItem, useSetItemPhoto, useWashes, useWriteLog, useZoneOf,
  type Home,
} from '@oevpets/data';
import Link from 'next/link';
import { Button, buttonClass, Card, ConfirmDialog, Loading, Page, Row, Rows } from 'oev-design-system/web';
import { useState } from 'react';

import { shortDay } from '@/lib/dates';
import { Photo } from '@/ui/Photo';
import { PhotoButton } from '@/ui/PhotoButton';
import { Problem } from '@/ui/Problem';
import { WithItem } from '@/ui/Things';
import { WithHome } from '@/ui/WithHome';

export function ThingDetails({ id }: { id: string }) {
  const { data: items } = useItems();
  const { data: pets = [] } = usePets();
  const item = items?.find((one) => one.id === id);
  const about = item && [
    item.gearType && gearNames[item.gearType], item.material, item.size && `Size ${item.size}`,
    ...pets.filter((pet) => item.petIds.includes(pet.id)).map(({ name }) => name),
  ].filter(Boolean).join(' · ');
  return (
    <Page
      title={item?.name ?? 'Thing'}
      subtitle={about}
      back={{ href: '/things', label: 'All things' }}
      picture={item ? <Photo of={item} size={72} /> : null}
      actions={item ? (
        <>
          <ItemPhoto item={item} />
          <Link href={`/things/${item.id}/edit`} className={buttonClass({ variant: 'secondary' })}>Edit</Link>
        </>
      ) : null}
    >
      <WithHome>{(home) => <WithItem id={id}>{(one) => <Details item={one} home={home} />}</WithItem>}</WithHome>
    </Page>
  );
}

function ItemPhoto({ item }: { item: Item }) {
  const setPhoto = useSetItemPhoto();
  return <PhotoButton has={!!item.photoPath} saving={setPhoto.isPending} problem={setPhoto.error?.message} onChoose={(jpeg) => setPhoto.mutate({ item, jpeg })} />;
}

function Details({ item, home }: { item: Item; home: Home }) {
  const retire = useRetireItem();
  const pets = home.pets.filter(({ id }) => item.petIds.includes(id));
  return (
    <>
      {isWorn(item.gearType) ? pets.map((pet) => <FitCard key={pet.id} item={item} pet={pet} />) : null}
      <Washes item={item} home={home} />
      <div>
        <Button
          variant="secondary"
          label={item.retired ? 'Use it again' : 'Put away'}
          loading={retire.isPending}
          onPress={() => retire.mutate({ id: item.id, retired: !item.retired })}
        />
        {item.retired ? null : <p className="oev-note">For what is worn out or lost. Its history stays.</p>}
        {retire.error ? <p role="alert" className="oev-error">{retire.error.message}</p> : null}
      </div>
    </>
  );
}

const FITS: Fit[] = ['good', 'tight', 'loose'];
/** How many old washes and checks are shown. */
const SHOWN = 10;

function FitCard({ item, pet }: { item: Item; pet: Pet }) {
  const { newId } = useData();
  const zone = useZoneOf()(item.householdId);
  const { data: checks, error, isLoadingError, refetch } = useFitChecks();
  const check = useCheckFit();
  const remove = useDeleteFitCheck();
  const [deleting, setDeleting] = useState<FitCheck | null>(null);
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!checks) return <Loading />;
  const mine = checks.filter(({ itemId, petId }) => itemId === item.id && petId === pet.id);
  const today = dayIn(zone, new Date());
  const due = fitDue(item, pet.id, checks, zone);
  const hint = collarHint(pet, item.gearType);
  return (
    <Card title={`Fit on ${pet.name}`}>
      {hint ? <p className="oev-note">{hint}</p> : null}
      {due ? <p>{due <= today ? 'Check it today' : `Next check ${shortDay(due)}`}</p> : null}
      <div className="row">
        {FITS.map((result) => (
          <Button
            key={result}
            small
            variant="soft"
            label={fitNames[result]}
            aria-label={`${fitNames[result]} on ${pet.name}`}
            disabled={check.isPending}
            onPress={() => check.mutate({ id: newId(), householdId: item.householdId, itemId: item.id, petId: pet.id, checkedOn: today, result })}
          />
        ))}
      </div>
      {check.error ? <p role="alert" className="oev-error">{check.error.message}</p> : null}
      <Rows>
        {mine.slice(0, SHOWN).map((one) => (
          <Row key={one.id} title={fitNames[one.result]} lines={[shortDay(one.checkedOn)]}>
            <Button small variant="quiet" label="Delete" aria-label={`Delete the check of ${shortDay(one.checkedOn)}`} onPress={() => setDeleting(one)} />
          </Row>
        ))}
      </Rows>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this check?"
        message={remove.error?.message ?? (deleting ? `${shortDay(deleting.checkedOn)} · ${fitNames[deleting.result]}` : '')}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        onCancel={() => setDeleting(null)}
      />
    </Card>
  );
}

function Washes({ item, home }: { item: Item; home: Home }) {
  const zone = useZoneOf()(item.householdId);
  const { data: items = [] } = useItems(); // Loaded, as this thing is one of them.
  const { data: washes, error, isLoadingError, refetch } = useWashes();
  const write = useWriteLog();
  const [deleting, setDeleting] = useState<Wash | null>(null);
  const people = home.households.find(({ id }) => id === item.householdId)?.people ?? [];
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!washes) return <Loading />;
  const mine = washes.filter(({ itemIds }) => itemIds.includes(item.id));
  if (!item.washable && mine.length === 0) return null;
  const others = deleting ? items.filter(({ id }) => id !== item.id && deleting.itemIds.includes(id)).map(({ name }) => name) : [];
  return (
    <Card title="Washing">
      <p>{describeWashing(item, washes, zone, dayIn(zone, new Date()), shortDay)}</p>
      {item.washable && !item.retired ? <Link href={`/things/wash?item=${item.id}`} className={buttonClass({ variant: 'soft', small: true })}>Log a wash</Link> : null}
      <Rows>
        {mine.slice(0, SHOWN).map((wash) => {
          const by = people.length > 1 && people.find(({ userId }) => userId === wash.washedBy)?.displayName;
          return (
            <Row key={wash.id} title={shortDay(wash.washedOn)} lines={[by]}>
              <Button small variant="quiet" label="Delete" aria-label={`Delete the wash of ${shortDay(wash.washedOn)}`} onPress={() => setDeleting(wash)} />
            </Row>
          );
        })}
      </Rows>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this wash?"
        message={write.error?.message ?? (others.length ? `It is also deleted for ${others.join(', ')}.` : 'It no longer counts as washed that day.')}
        confirmLabel="Delete"
        destructive
        loading={write.isPending}
        onConfirm={() => deleting && write.mutate({ type: 'delete', wash: deleting }, { onSuccess: () => setDeleting(null) })}
        onCancel={() => setDeleting(null)}
      />
    </Card>
  );
}
