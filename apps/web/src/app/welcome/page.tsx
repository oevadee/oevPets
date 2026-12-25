import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { getAccount, getProfile } from '@/lib/server';
import { EditProfile } from '@/ui/EditProfile';

export const metadata: Metadata = { title: 'Welcome' };

/** Before the app opens for somebody new, filled in with what another oev app knows. Saving lets friends find them. */
export default async function WelcomePage() {
  const account = await getAccount();
  if (!account) redirect('/sign-in');
  if (await getProfile()) redirect('/');
  const known = await account.knownProfile();
  return (
    <main className="narrow stack">
      <h1 className="oev-title">Welcome</h1>
      <p className="oev-muted">Pick a name and a username. They are the same in every oev app, and friends find you by the username.</p>
      <EditProfile {...known} submitLabel="Continue" />
    </main>
  );
}
