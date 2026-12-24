'use client';

import { useRouter } from 'next/navigation';
import { SignIn } from 'oev-design-system/web';

import { account } from '@/lib/browser';

export function SignInForm() {
  const router = useRouter();
  return (
    <SignIn
      app="oevPets"
      about="Food, walks, meds, toys and gear for your pets."
      onSignIn={account.signIn}
      onSignUp={account.signUp}
      onForgot={account.forgot}
      onDone={() => {
        router.replace('/');
        router.refresh();
      }}
    />
  );
}
