import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { getAccount, getProfile } from '@/lib/server';
import { AppData } from '@/ui/AppData';
import { FreshProfile } from '@/ui/FreshProfile';
import { NavBar } from '@/ui/NavBar';

/** Everything in here needs an account with a username. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!(await getAccount())) redirect('/sign-in');
  const profile = await getProfile();
  if (!profile) redirect('/welcome');
  return (
    <AppData profile={profile}>
      <FreshProfile />
      <NavBar />
      <main className="page stack">{children}</main>
    </AppData>
  );
}
