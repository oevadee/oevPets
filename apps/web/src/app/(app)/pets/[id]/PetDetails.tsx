'use client';

import { describePet, today, type Pet } from '@oevpets/core';
import { useSetPhoto } from '@oevpets/data';
import Link from 'next/link';
import { buttonClass, Card } from 'oev-design-system/web';

import { Photo } from '@/ui/Photo';
import { PhotoButton } from '@/ui/PhotoButton';
import { PetThings } from '@/ui/Things';
import { WithPet } from '@/ui/WithPet';

import { Meals } from './Meals';
import { Measurements } from './Measurements';
import { Medicines } from './Medicines';

export function PetDetails({ id }: { id: string }) {
  return <WithPet id={id}>{(pet) => <Details pet={pet} />}</WithPet>;
}

function Details({ pet }: { pet: Pet }) {
  const setPhoto = useSetPhoto();
  return (
    <>
      <div className="row">
        <Photo of={pet} size={96} />
        <div className="grow">
          <h1 className="oev-title">{pet.name}</h1>
          <p className="oev-muted">{describePet(pet, today())}</p>
        </div>
        <Link href={`/pets/${pet.id}/edit`} className={buttonClass({ variant: 'secondary' })}>Edit</Link>
      </div>
      <PhotoButton has={!!pet.photoPath} saving={setPhoto.isPending} problem={setPhoto.error?.message} onChoose={(jpeg) => setPhoto.mutate({ pet, jpeg })} />
      {pet.allergies ? <Card title="Allergies"><p className="oev-muted">{pet.allergies}</p></Card> : null}
      <Medicines pet={pet} />
      <Meals pet={pet} />
      <PetThings pet={pet} />
      <Measurements pet={pet} />
    </>
  );
}
