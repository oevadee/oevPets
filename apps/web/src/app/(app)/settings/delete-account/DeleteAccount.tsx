'use client';

import { describeLeaving, describeLogin } from '@oevpets/core';
import { useData, useDeleteAccount, useHouseholds, useOtherApps } from '@oevpets/data';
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
  const { data: others = [], isLoading } = useOtherApps(); // Without an answer the login stays where another app uses it.
  const remove = useDeleteAccount();
  const [asking, setAsking] = useState<'here' | 'everywhere' | null>(null);
  const names = others.join(' and ');

  const leave = async () => {
    await account.signOut();
    router.replace('/sign-in');
    router.refresh();
  };
  return (
    <>
      <h1 className="oev-title">Delete account</h1>
      {isLoadingError ? <Problem error={error} onRetry={refetch} /> : !households || isLoading ? <Loading /> : (
        <Card>
          <div className="stack">
            <p>{describeLogin(others)}</p>
            {households.map((household) => <p key={household.id}>{describeLeaving(household, profile.userId)}</p>)}
            <p className="oev-muted">To keep a copy, export your data in <Link href="/settings">Profile and settings</Link> first.</p>
            <Button variant="danger" label="Delete account" onPress={() => setAsking('here')} />
            {others.length ? <Button variant="danger" label={`Delete ${names} too`} onPress={() => setAsking('everywhere')} /> : null}
          </div>
        </Card>
      )}
      <ConfirmDialog
        open={asking !== null}
        title="Delete your account?"
        message={remove.error?.message ?? (asking === 'everywhere' ? `Everything in oevPets and ${names} goes, and your login. This cannot be undone.` : 'This cannot be undone.')}
        confirmLabel="Delete account"
        destructive
        loading={remove.isPending || remove.isSuccess}
        onConfirm={() => remove.mutate(asking === 'everywhere', { onSuccess: leave })}
        onCancel={() => {
          setAsking(null);
          remove.reset();
        }}
      />
    </>
  );
}
