'use client';

import { useRouter } from 'next/navigation';
import { Button } from 'oev-design-system/web';
import { useState } from 'react';

import { account } from '@/lib/browser';

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <Button
      label="Sign out"
      variant="secondary"
      loading={loading}
      onPress={async () => {
        setLoading(true);
        await account.signOut();
        router.replace('/sign-in');
        router.refresh();
      }}
    />
  );
}
