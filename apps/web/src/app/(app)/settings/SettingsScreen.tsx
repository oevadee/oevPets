'use client';

import { useData } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Card, Settings } from 'oev-design-system/web';
import { useState } from 'react';

import { account } from '@/lib/browser';
import { EditProfile } from '@/ui/EditProfile';

import { DataSettings } from './DataSettings';
import { HouseholdSettings } from './HouseholdSettings';

/** In the order that every oev app has. */
export function SettingsScreen({ email, version }: { email: string | null; version: string }) {
  const router = useRouter();
  const { profile } = useData();
  const [leaving, setLeaving] = useState(false);
  const signOut = async () => {
    setLeaving(true);
    await account.signOut();
    router.replace('/sign-in');
    router.refresh();
  };
  return (
    <Settings
      version={version}
      profile={<Card title="Profile"><EditProfile name={profile.displayName} username={profile.username} /></Card>}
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
