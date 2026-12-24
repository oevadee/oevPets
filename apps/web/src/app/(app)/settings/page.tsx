import type { Metadata } from 'next';

import { getAccount, getProfile } from '@/lib/server';

import { SettingsScreen } from './SettingsScreen';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const [account, profile] = await Promise.all([getAccount(), getProfile()]);
  return (
    <>
      <h1 className="oev-title">Settings</h1>
      <SettingsScreen email={account?.email ?? null} profile={profile} />
    </>
  );
}
