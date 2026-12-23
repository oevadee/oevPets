import type { Metadata } from 'next';
import { Card } from 'oev-design-system/web';

import { getProfile } from '@/lib/server';
import { ProfileForm } from '@/ui/ProfileForm';

import { DataSettings } from './DataSettings';
import { HouseholdSettings } from './HouseholdSettings';
import { SignOutButton } from './SignOutButton';
import { ThemeSettings } from './ThemeSettings';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const profile = await getProfile();
  return (
    <>
      <h1 className="title">Settings</h1>
      <Card title="Profile">{profile ? <ProfileForm profile={profile} submitLabel="Save" /> : null}</Card>
      <HouseholdSettings />
      <Card title="Look">
        <ThemeSettings />
      </Card>
      <DataSettings />
      <SignOutButton />
    </>
  );
}
