import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { getAccount } from '@/lib/server';

import { SignInForm } from './SignInForm';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage() {
  if (await getAccount()) redirect('/');
  return (
    <main className="narrow">
      <SignInForm />
    </main>
  );
}
