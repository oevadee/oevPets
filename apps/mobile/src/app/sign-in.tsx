import { SignIn } from 'oev-design-system/native';

import { account } from '@/session/client';

/** The first screen. After signing in the session changes, and the layout shows the next one. */
export default function SignInScreen() {
  return (
    <SignIn
      app="oevPets"
      about="Food, walks, meds, toys and gear for your pets."
      onSignIn={account.signIn}
      onSignUp={account.signUp}
      onForgot={account.forgot}
    />
  );
}
