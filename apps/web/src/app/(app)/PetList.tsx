'use client';

import { describePet, today } from '@oevpets/core';
import { useHouseholds, usePets } from '@oevpets/data';
import Link from 'next/link';
import { buttonClass, Card, Loading } from 'oev-design-system/web';

import { HouseholdStart } from '@/ui/HouseholdStart';
import { PetPhoto } from '@/ui/PetPhoto';
import { Problem } from '@/ui/Problem';

export function PetList() {
  const households = useHouseholds();
  const pets = usePets();
  const failed = households.isLoadingError ? households : pets.isLoadingError ? pets : null;
  if (failed) return <Problem error={failed.error!} onRetry={failed.refetch} />;
  if (!households.data || !pets.data) return <Loading />;
  if (households.data.length === 0) return <HouseholdStart />;
  const addLink = <Link href="/pets/new" className={buttonClass({ variant: 'primary' })}>Add a pet</Link>;
  if (pets.data.length === 0) {
    return (
      <>
        <h1 className="title">Pets</h1>
        <Card title="No pets yet">
          <p className="oev-muted">Add your first pet to start.</p>
          <div className="row">{addLink}</div>
        </Card>
      </>
    );
  }
  return (
    <>
      <div className="row between">
        <h1 className="title">Pets</h1>
        {addLink}
      </div>
      <ul className="pet-grid">
        {pets.data.map((pet) => (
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
