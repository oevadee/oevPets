'use client';

import type { Feeding } from '@oevpets/core';
import { useFeedings, useWriteLog } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, ConfirmDialog, EmptyState, Loading } from 'oev-design-system/web';
import { useState } from 'react';

import { FeedingForm } from '@/ui/FeedingForm';
import { Problem } from '@/ui/Problem';
import { WithHome } from '@/ui/WithHome';

export function EditFeeding({ id }: { id: string }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useFeedings();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const feeding = data.find((one) => one.id === id);
  if (!feeding) {
    return <EmptyState title="This is not here" body="It may have been deleted, or is older than two weeks." action={{ label: 'All food', onPress: () => router.replace('/food') }} />;
  }
  return <Edit feeding={feeding} />;
}

function Edit({ feeding }: { feeding: Feeding }) {
  const router = useRouter();
  const write = useWriteLog(() => router.replace('/food'));
  const [asking, setAsking] = useState(false);
  return (
    <>
      <h1 className="oev-title">Edit feeding</h1>
      <WithHome>{(home) => <FeedingForm start={{ ...feeding, grams: String(feeding.grams) }} home={home} />}</WithHome>
      <Button variant="danger" label="Delete feeding" onPress={() => setAsking(true)} />
      <ConfirmDialog
        open={asking}
        title="Delete this feeding?"
        message={write.error?.message ?? 'The food counts as not eaten.'}
        confirmLabel="Delete"
        destructive
        loading={write.isPending}
        onConfirm={() => write.mutate({ type: 'delete', feeding })}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
