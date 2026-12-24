'use client';

import {
  byWalker, dayIn, describeNeeds, describeTotals, formatDistance, formatMinutes, hasModule, ofPet, walkMinutes, weekly,
  type Pet, type Walk,
} from '@oevpets/core';
import { useWalks, useZoneOf, type Home } from '@oevpets/data';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { buttonClass, Card, Chip, EmptyState, Loading } from 'oev-design-system/web';
import { useState } from 'react';

import { NoPets } from '@/ui/NoPets';
import { Problem } from '@/ui/Problem';
import { WeekChart } from '@/ui/WeekChart';
import { WithHome } from '@/ui/WithHome';

export function Walks() {
  const { data } = useWalks();
  return (
    <WithHome title="Walks" actions={({ pets }) => (pets.length === 0 || data?.length === 0 ? null : <Log />)}>
      {(home) => (home.pets.length ? <History home={home} /> : <NoPets />)}
    </WithHome>
  );
}

const Log = () => <Link href="/walks/new" className={buttonClass({ variant: 'primary' })}>Log a walk</Link>;

function History({ home }: { home: Home }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useWalks();
  const zoneOf = useZoneOf();
  const [petId, setPetId] = useState<string | null>(null);
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  if (data.length === 0) {
    return <EmptyState title="No walks yet" body="Log a walk to see it here, with the stats." action={{ label: 'Log a walk', onPress: () => router.push('/walks/new') }} />;
  }

  const walkers = home.pets.filter((pet) => hasModule(pet, 'walks') || ofPet(data, pet.id).length > 0);
  const walks = ofPet(data, petId);
  const people = home.households.flatMap((household) => household.people);
  const personName = (id: string | null) => people.find(({ userId }) => userId === id)?.displayName ?? 'Somebody who left';
  return (
    <>
      {walkers.length > 1 ? (
        <div className="row" role="group" aria-label="Show walks of">
          <Chip label="All" selected={petId === null} onPress={() => setPetId(null)} />
          {walkers.map(({ id, name }) => <Chip key={id} label={name} selected={petId === id} onPress={() => setPetId(id)} />)}
        </div>
      ) : null}
      {walks.length === 0 ? <EmptyState title="No walks yet" body="The last 12 weeks have none with this pet." /> : (
        <>
          <Card title="Last 12 weeks">
            <WeekChart weeks={weekly(walks, zoneOf, dayIn(zoneOf(home.households[0].id), new Date()))} />
          </Card>
          {people.length > 1 ? (
            <Card title="Who walked">
              <ul className="people">
                {byWalker(walks).map(({ walkerId, ...sum }) => (
                  <li key={walkerId ?? ''} className="row">
                    <span className="grow">{personName(walkerId)}</span>
                    <span className="oev-muted">{describeTotals(sum)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          <Card title="History">
            <ul className="walks">
              {walks.map((walk) => <li key={walk.id}><WalkRow walk={walk} pets={home.pets} walker={people.length > 1 ? personName(walk.walkerId) : null} /></li>)}
            </ul>
          </Card>
        </>
      )}
    </>
  );
}

function WalkRow({ walk, pets, walker }: { walk: Walk; pets: Pet[]; walker: string | null }) {
  const nameOf = (id: string) => pets.find((pet) => pet.id === id)?.name ?? 'Removed pet';
  const needs = describeNeeds(walk, nameOf);
  return (
    <Link href={`/walks/${walk.id}`} className="walk">
      <span>{walk.pets.map(({ petId }) => nameOf(petId)).join(', ')}</span>
      <span className="oev-note">
        {[
          new Date(walk.startedAt).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }),
          formatMinutes(walkMinutes(walk)),
          walk.distance && formatDistance(walk.distance),
          walker,
        ].filter(Boolean).join(' · ')}
      </span>
      {needs ? <span className="oev-note">{needs}</span> : null}
      {walk.note ? <span className="oev-note">{walk.note}</span> : null}
    </Link>
  );
}
