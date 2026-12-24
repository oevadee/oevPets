'use client';

import type { Dose } from '@oevpets/core';
import { useDoses, useWriteLog } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, ConfirmDialog, EmptyState, Loading } from 'oev-design-system/web';
import { useState } from 'react';

import { DoseForm } from '@/ui/DoseForm';
import { WithMedicine } from '@/ui/Meds';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';

export function EditDose({ id }: { id: string }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useDoses();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const dose = data.find((one) => one.id === id);
  if (!dose) {
    return <EmptyState title="This is not here" body="It may have been deleted." action={{ label: 'Today', onPress: () => router.replace('/') }} />;
  }
  return <Edit dose={dose} />;
}

function Edit({ dose }: { dose: Dose }) {
  const router = useRouter();
  const write = useWriteLog(() => router.replace('/'));
  const [asking, setAsking] = useState(false);
  return (
    <>
      <h1 className="oev-title">Edit dose</h1>
      <WithMedicine id={dose.medicineId}>
        {(medicine) => <WithHome>{(home) => <DoseForm start={dose} medicine={medicine} home={home} />}</WithHome>}
      </WithMedicine>
      <Button variant="danger" label="Delete" onPress={() => setAsking(true)} />
      <ConfirmDialog
        open={asking}
        title="Delete this entry?"
        message={write.error?.message ?? (dose.slot ? 'The dose is then open again, as if nobody had given it.' : 'It then counts as not given.')}
        confirmLabel="Delete"
        destructive
        loading={write.isPending}
        onConfirm={() => write.mutate({ type: 'delete', dose })}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
