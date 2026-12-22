'use client';

import { dayIn, describePet, describeTotals, hasModule, ofPet, totals, walkDay, type Pet, type Walk } from '@oevpets/core';
import { useWalks, useZoneOf, type Home } from '@oevpets/data';
import Link from 'next/link';
import { buttonClass, Loading } from 'oev-design-system/web';

import { NoPets } from '@/ui/NoPets';
import { PetPhoto } from '@/ui/PetPhoto';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';

/** What every pet had today. */
export function Today() {
  return <WithHome>{({ pets }) => <Pets pets={pets} />}</WithHome>;
}

function Pets({ pets }: Pick<Home, 'pets'>) {
  const { data: walks, error, isLoadingError, refetch } = useWalks();
  const canWalk = pets.some((pet) => hasModule(pet, 'walks'));
  return (
    <>
      <div className="row between">
        <h1 className="title">Today</h1>
        {canWalk ? <Link href="/walks/new" className={buttonClass({ variant: 'primary' })}>Log a walk</Link> : null}
      </div>
      {pets.length === 0 ? <NoPets /> : isLoadingError ? <Problem error={error} onRetry={refetch} /> : !walks ? <Loading /> : (
        <ul className="pet-grid">
          {pets.map((pet) => <li key={pet.id}><PetToday pet={pet} walks={walks} /></li>)}
        </ul>
      )}
    </>
  );
}

function PetToday({ pet, walks }: { pet: Pet; walks: Walk[] }) {
  const zoneOf = useZoneOf();
  const now = dayIn(zoneOf(pet.householdId), new Date());
  const mine = ofPet(walks, pet.id).filter((walk) => walkDay(walk, zoneOf) === now);
  const last = mine[0];
  return (
    <Link href={`/pets/${pet.id}`} className="pet-card">
      <PetPhoto pet={pet} size={64} />
      <span className="pet-words">
        <span className="oev-heading">{pet.name}</span>
        {hasModule(pet, 'walks') ? (
          <>
            <span className="oev-note">{mine.length ? describeTotals(totals(mine)) : 'No walk yet'}</span>
            {last ? <span className="oev-note">Last one at {new Date(last.startedAt).toLocaleTimeString(undefined, { timeStyle: 'short' })}</span> : null}
          </>
        ) : <span className="oev-note">{describePet(pet, now)}</span>}
      </span>
    </Link>
  );
}
