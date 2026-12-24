import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { getAccount, getProfile } from '@/lib/server';
import { EditProfile } from '@/ui/EditProfile';

export const metadata: Metadata = { title: 'Welcome' };

/** Between creating an account and the app: everybody has a username, so that friends can find them later. */
export default async function WelcomePage() {
  const account = await getAccount();
  if (!account) redirect('/sign-in');
  if (await getProfile()) redirect('/');
  const known = await account.knownProfile(); // From another oev app.
  return (
    <main className="narrow stack">
      <h1 className="oev-title">Welcome</h1>
      <p className="oev-muted">Choose how other people see you.</p>
      <EditProfile {...known} submitLabel="Continue" />
    </main>
  );
}
