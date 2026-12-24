import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { getAccount, getProfile } from '@/lib/server';
import { ProfileForm } from '@/ui/ProfileForm';

export const metadata: Metadata = { title: 'Welcome' };

/** Between creating an account and the app: everybody has a username, so that friends can find them later. */
export default async function WelcomePage() {
  if (!(await getAccount())) redirect('/sign-in');
  if (await getProfile()) redirect('/');
  return (
    <main className="narrow stack">
      <h1 className="oev-title">Welcome</h1>
      <p className="oev-muted">Choose how other people see you.</p>
      <ProfileForm submitLabel="Continue" />
    </main>
  );
}
