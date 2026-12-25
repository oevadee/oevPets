'use client';

import { describePet, today, type Pet } from '@oevpets/core';
import { usePet, useSetPhoto } from '@oevpets/data';
import Link from 'next/link';
import { buttonClass, Card, Page } from 'oev-design-system/web';

import { Photo } from '@/ui/Photo';
import { PhotoButton } from '@/ui/PhotoButton';
import { PetThings } from '@/ui/Things';
import { WithPet } from '@/ui/WithPet';

import { Meals } from './Meals';
import { Measurements } from './Measurements';
import { Medicines } from './Medicines';

export function PetDetails({ id }: { id: string }) {
  const { data: pet } = usePet(id);
  return (
    <Page
      title={pet?.name ?? 'Pet'}
      subtitle={pet ? describePet(pet, today()) : null}
      back={{ href: '/pets', label: 'All pets' }}
      picture={pet ? <Photo of={pet} size={72} /> : null}
      actions={pet ? (
        <>
          <PetPhoto pet={pet} />
          <Link href={`/pets/${pet.id}/edit`} className={buttonClass({ variant: 'secondary' })}>Edit</Link>
        </>
      ) : null}
    >
      <WithPet id={id}>{(one) => <Details pet={one} />}</WithPet>
    </Page>
  );
}

function PetPhoto({ pet }: { pet: Pet }) {
  const setPhoto = useSetPhoto();
  return <PhotoButton has={!!pet.photoPath} saving={setPhoto.isPending} problem={setPhoto.error?.message} onChoose={(jpeg) => setPhoto.mutate({ pet, jpeg })} />;
}

function Details({ pet }: { pet: Pet }) {
  return (
    <>
      {pet.allergies ? <Card title="Allergies"><p className="oev-muted">{pet.allergies}</p></Card> : null}
      <Medicines pet={pet} />
      <Meals pet={pet} />
      <PetThings pet={pet} />
      <Measurements pet={pet} />
    </>
  );
}
