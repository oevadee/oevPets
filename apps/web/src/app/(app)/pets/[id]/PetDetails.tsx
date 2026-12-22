'use client';

import { describePet, today, type Pet } from '@oevpets/core';
import { useSetPhoto } from '@oevpets/data';
import Link from 'next/link';
import { Button, buttonClass, Card } from 'oev-design-system/web';
import { useRef, useState, type ChangeEvent } from 'react';

import { squarePhoto } from '@/lib/photo';
import { PetPhoto } from '@/ui/PetPhoto';
import { WithPet } from '@/ui/WithPet';

import { Meals } from './Meals';
import { Measurements } from './Measurements';
import { Medicines } from './Medicines';

export function PetDetails({ id }: { id: string }) {
  return <WithPet id={id}>{(pet) => <Details pet={pet} />}</WithPet>;
}

function Details({ pet }: { pet: Pet }) {
  return (
    <>
      <div className="row">
        <PetPhoto pet={pet} size={96} />
        <div className="grow">
          <h1 className="title">{pet.name}</h1>
          <p className="oev-muted">{describePet(pet, today())}</p>
        </div>
        <Link href={`/pets/${pet.id}/edit`} className={buttonClass({ variant: 'secondary' })}>Edit</Link>
      </div>
      <PhotoButton pet={pet} />
      {pet.allergies ? <Card title="Allergies"><p className="oev-muted">{pet.allergies}</p></Card> : null}
      <Medicines pet={pet} />
      <Meals pet={pet} />
      <Measurements pet={pet} />
    </>
  );
}

function PhotoButton({ pet }: { pet: Pet }) {
  const input = useRef<HTMLInputElement>(null);
  const setPhoto = useSetPhoto();
  const [unreadable, setUnreadable] = useState(false);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // So that the same picture can be chosen again.
    if (!file) return;
    setUnreadable(false);
    try {
      setPhoto.mutate({ pet, jpeg: await squarePhoto(file) });
    } catch {
      setUnreadable(true);
    }
  }

  const problem = unreadable ? 'This picture cannot be opened. Try a JPEG or PNG.' : setPhoto.error?.message;
  return (
    <div>
      <input ref={input} type="file" accept="image/*" hidden aria-label="Photo" onChange={choose} />
      <Button small variant="soft" label={pet.photoPath ? 'Change photo' : 'Add photo'} loading={setPhoto.isPending} onPress={() => input.current?.click()} />
      {problem ? <p role="alert" className="oev-error">{problem}</p> : null}
    </div>
  );
}
