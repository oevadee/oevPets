'use client';

import type { Profile } from '@oevpets/core';
import { useRouter } from 'next/navigation';
import { Card, Settings } from 'oev-design-system/web';
import { useState } from 'react';

import { account } from '@/lib/browser';
import { EditProfile } from '@/ui/EditProfile';

import { DataSettings } from './DataSettings';
import { HouseholdSettings } from './HouseholdSettings';

/** In the order that every oev app has. */
export function SettingsScreen({ email, profile }: { email: string | null; profile: Profile | null }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const signOut = async () => {
    setLeaving(true);
    await account.signOut();
    router.replace('/sign-in');
    router.refresh();
  };
  return (
    <Settings
      profile={profile ? <Card title="Profile"><EditProfile name={profile.displayName} username={profile.username} /></Card> : null}
      data={<DataSettings />}
      account={{
        email,
        busy: leaving ? 'signing-out' : null,
        onSignOut: () => void signOut(),
        onDelete: () => router.push('/settings/delete-account'), // Says what happens to each household, and asks there.
      }}
    >
      <HouseholdSettings />
    </Settings>
  );
}
