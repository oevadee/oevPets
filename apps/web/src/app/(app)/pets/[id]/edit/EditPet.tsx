'use client';

import type { Pet } from '@oevpets/core';
import { useArchivePet } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, ConfirmDialog } from 'oev-design-system/web';
import { useState } from 'react';

import { PetForm } from '@/ui/PetForm';
import { WithPet } from '@/ui/WithPet';

export function EditPet({ id }: { id: string }) {
  return <WithPet id={id}>{(pet) => <Edit pet={pet} />}</WithPet>;
}

function Edit({ pet }: { pet: Pet }) {
  const router = useRouter();
  const archive = useArchivePet();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <h1 className="title">Edit {pet.name}</h1>
      <PetForm start={pet} />
      <Button variant="danger" label="Remove pet" onPress={() => setAsking(true)} />
      <ConfirmDialog
        open={asking}
        title={`Remove ${pet.name}?`}
        message={archive.error?.message ?? 'Nobody in the household will see this pet any more.'}
        confirmLabel="Remove"
        destructive
        loading={archive.isPending}
        onConfirm={() => archive.mutate(pet.id, { onSuccess: () => router.replace('/pets') })}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
