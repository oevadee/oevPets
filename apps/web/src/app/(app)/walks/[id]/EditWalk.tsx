'use client';

import { walkFields, type Walk } from '@oevpets/core';
import { useFriends, useSharedWalks, useWalks, useWriteLog } from '@oevpets/data';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, buttonClass, ConfirmDialog, EmptyState, Loading } from 'oev-design-system/web';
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
  const write = useWriteLog(() => router.replace('/walks'));
  const [asking, setAsking] = useState(false);
  return (
    <>
      <h1 className="oev-title">Edit walk</h1>
      <WithHome>{(home) => <WalkForm start={walkFields(walk)} home={home} />}</WithHome>
      <Share walk={walk} />
      <Button variant="danger" label="Delete walk" onPress={() => setAsking(true)} />
      <ConfirmDialog
        open={asking}
        title="Delete this walk?"
        message={write.error?.message ?? 'It will no longer count in the stats.'}
        confirmLabel="Delete"
        destructive
        loading={write.isPending}
        onConfirm={() => write.mutate({ type: 'delete', walk })}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}

/** Nothing for somebody without friends. */
function Share({ walk }: { walk: Walk }) {
  const { data: friends = [] } = useFriends();
  const { data: shared } = useSharedWalks();
  if (!shared || !friends.some(({ state }) => state === 'friend')) return null;
  if (shared.includes(walk.id)) return <p className="oev-muted">You shared this walk with your friends.</p>;
  return <Link href={`/friends/share?walk=${walk.id}`} className={buttonClass({ variant: 'soft' })}>Share with friends</Link>;
}
