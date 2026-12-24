'use client';

import { describePet, today, type Pet } from '@oevpets/core';
import Link from 'next/link';
import { buttonClass } from 'oev-design-system/web';

import { NoPets } from '@/ui/NoPets';
import { Photo } from '@/ui/Photo';
import { WithHome } from '@/ui/WithHome';

export function PetList() {
  return <WithHome title="Pets" actions={({ pets }) => pets.length ? <Add /> : null}>{({ pets }) => <Pets pets={pets} />}</WithHome>;
}

const Add = () => <Link href="/pets/new" className={buttonClass({ variant: 'primary' })}>Add a pet</Link>;

function Pets({ pets }: { pets: Pet[] }) {
  if (pets.length === 0) return <NoPets />;
  return (
    <ul className="pet-grid">
      {pets.map((pet) => (
        <li key={pet.id}>
          <Link href={`/pets/${pet.id}`} className="oev-card pet-card">
            <Photo of={pet} size={64} />
            <span className="pet-words">
              <span className="oev-heading">{pet.name}</span>
              <span className="oev-note">{describePet(pet, today())}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
