'use client';

import { describeLeaving } from '@oevpets/core';
import { useData, useDeleteAccount, useHouseholds } from '@oevpets/data';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Card, ConfirmDialog, Loading } from 'oev-design-system/web';
import { useState } from 'react';

import { account } from '@/lib/browser';
import { Problem } from '@/ui/Problem';

export function DeleteAccount() {
  const router = useRouter();
  const { profile } = useData();
  const { data: households, error, isLoadingError, refetch } = useHouseholds();
  const remove = useDeleteAccount();
  const [asking, setAsking] = useState(false);

  const leave = async () => {
    await account.signOut();
    router.replace('/sign-in');
    router.refresh();
  };
  return (
    <>
      <h1 className="title">Delete account</h1>
      {isLoadingError ? <Problem error={error} onRetry={refetch} /> : !households ? <Loading /> : (
        <Card>
          <div className="stack">
            <p>Your login, your name and your username are deleted at once, for good.</p>
            {households.map((household) => <p key={household.id}>{describeLeaving(household, profile.userId)}</p>)}
            <p className="oev-muted">To keep a copy, export your data in <Link href="/settings">Settings</Link> first.</p>
            <Button variant="danger" label="Delete account" onPress={() => setAsking(true)} />
          </div>
        </Card>
      )}
      <ConfirmDialog
        open={asking}
        title="Delete your account?"
        message={remove.error?.message ?? 'This cannot be undone.'}
        confirmLabel="Delete account"
        destructive
        loading={remove.isPending || remove.isSuccess}
        onConfirm={() => remove.mutate(undefined, { onSuccess: leave })}
        onCancel={() => {
          setAsking(false);
          remove.reset();
        }}
      />
    </>
  );
}
