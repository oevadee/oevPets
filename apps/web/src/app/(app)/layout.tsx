import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { getAccount, getProfile } from '@/lib/server';
import { NavBar } from '@/ui/NavBar';

/** Everything in here needs an account with a username. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!(await getAccount())) redirect('/sign-in');
  if (!(await getProfile())) redirect('/welcome');
  return (
    <>
      <NavBar />
      <main className="page stack">{children}</main>
    </>
  );
}
