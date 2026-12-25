import type { Metadata } from 'next';
import { Page } from 'oev-design-system/web';

import { getAccount } from '@/lib/server';

import { version } from '../../../../package.json';

import { MyProfile } from './MyProfile';
import { SettingsScreen } from './SettingsScreen';

export const metadata: Metadata = { title: 'Profile and settings' };

export default async function SettingsPage() {
  const account = await getAccount();
  return (
    <Page title="Profile and settings">
      <MyProfile />
      <SettingsScreen email={account?.email ?? null} version={`oevPets ${version}`} />
    </Page>
  );
}
