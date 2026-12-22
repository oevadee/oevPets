'use client';

import { describePet, today, type Pet } from '@oevpets/core';
import Link from 'next/link';
import { buttonClass } from 'oev-design-system/web';

import { NoPets } from '@/ui/NoPets';
import { PetPhoto } from '@/ui/PetPhoto';
import { WithHome } from '@/ui/WithHome';

export function PetList() {
  return <WithHome>{({ pets }) => <Pets pets={pets} />}</WithHome>;
}

function Pets({ pets }: { pets: Pet[] }) {
  if (pets.length === 0) {
    return (
      <>
        <h1 className="title">Pets</h1>
        <NoPets />
      </>
    );
  }
  return (
    <>
      <div className="row between">
        <h1 className="title">Pets</h1>
        <Link href="/pets/new" className={buttonClass({ variant: 'primary' })}>Add a pet</Link>
      </div>
      <ul className="pet-grid">
        {pets.map((pet) => (
          <li key={pet.id}>
            <Link href={`/pets/${pet.id}`} className="pet-card">
              <PetPhoto pet={pet} size={64} />
              <span className="pet-words">
                <span className="oev-heading">{pet.name}</span>
                <span className="oev-note">{describePet(pet, today())}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
