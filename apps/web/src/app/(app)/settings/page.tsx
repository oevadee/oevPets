import type { Metadata } from 'next';

import { getAccount } from '@/lib/server';

import { version } from '../../../../package.json';

import { MyProfile } from './MyProfile';
import { SettingsScreen } from './SettingsScreen';

export const metadata: Metadata = { title: 'Profile and settings' };

export default async function SettingsPage() {
  const account = await getAccount();
  return (
    <>
      <h1 className="oev-title">Profile and settings</h1>
      <MyProfile />
      <SettingsScreen email={account?.email ?? null} version={`oevPets ${version}`} />
    </>
  );
}
