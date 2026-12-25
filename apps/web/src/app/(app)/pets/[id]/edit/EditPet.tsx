'use client';

import type { Pet } from '@oevpets/core';
import { useArchivePet, usePet } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, ConfirmDialog, Page } from 'oev-design-system/web';
import { useState } from 'react';

import { PetForm } from '@/ui/PetForm';
import { WithPet } from '@/ui/WithPet';

export function EditPet({ id }: { id: string }) {
  const { data } = usePet(id);
  return (
    <Page title={data ? `Edit ${data.name}` : 'Edit pet'} width="form">
      <WithPet id={id}>{(pet) => <Edit pet={pet} />}</WithPet>
    </Page>
  );
}

function Edit({ pet }: { pet: Pet }) {
  const router = useRouter();
  const archive = useArchivePet(() => router.replace('/pets'));
  const [asking, setAsking] = useState(false);
  return (
    <>
      <PetForm start={pet} />
      <Button variant="danger" label="Remove pet" onPress={() => setAsking(true)} />
      <ConfirmDialog
        open={asking}
        title={`Remove ${pet.name}?`}
        message={archive.error?.message ?? 'Nobody in the household will see this pet any more.'}
        confirmLabel="Remove"
        destructive
        loading={archive.isPending}
        onConfirm={() => archive.mutate(pet.id)}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
