import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { getAccount } from '@/lib/server';

import { SignInForm } from './SignInForm';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage() {
  if (await getAccount()) redirect('/');
  return (
    <main className="narrow stack">
      <h1 className="oev-title">oevPets</h1>
      <p className="oev-muted">Food, walks, meds, toys and gear for your pets.</p>
      <SignInForm />
    </main>
  );
}
