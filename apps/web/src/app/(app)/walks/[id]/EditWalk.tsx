'use client';

import { walkFields, type Walk } from '@oevpets/core';
import { useWalks, useWriteWalk } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, ConfirmDialog, EmptyState, Loading } from 'oev-design-system/web';
import { useState } from 'react';

import { Problem } from '@/ui/Problem';
import { WalkForm } from '@/ui/WalkForm';
import { WithHome } from '@/ui/WithHome';

export function EditWalk({ id }: { id: string }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useWalks();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const walk = data.find((one) => one.id === id);
  if (!walk) {
    return <EmptyState title="This walk is not here" body="It may have been deleted." action={{ label: 'All walks', onPress: () => router.replace('/walks') }} />;
  }
  return <Edit walk={walk} />;
}

function Edit({ walk }: { walk: Walk }) {
  const router = useRouter();
  const write = useWriteWalk();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <h1 className="title">Edit walk</h1>
      <WithHome>{(home) => <WalkForm start={walkFields(walk)} home={home} />}</WithHome>
      <Button variant="danger" label="Delete walk" onPress={() => setAsking(true)} />
      <ConfirmDialog
        open={asking}
        title="Delete this walk?"
        message={write.error?.message ?? 'It will no longer count in the stats.'}
        confirmLabel="Delete"
        destructive
        loading={write.isPending}
        onConfirm={() => write.mutate({ type: 'delete', walk }, { onSuccess: () => router.replace('/walks') })}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
