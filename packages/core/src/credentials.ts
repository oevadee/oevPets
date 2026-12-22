import type { SignInResult, SignUpResult } from './account';

/** The same as `minimum_password_length` in supabase/config.toml. */
export const MIN_PASSWORD = 8;

/** What is wrong with it, or null. Only catches typing mistakes: the server decides. */
export function checkEmail(email: string): string | null {
  return /^\S+@\S+\.\S+$/.test(email.trim()) ? null : 'Enter an email address, such as ana@example.com.';
}

export function checkPassword(password: string): string | null {
  return password.length >= MIN_PASSWORD ? null : `Use at least ${MIN_PASSWORD} characters.`;
}

const OFFLINE = 'Could not reach oevPets. Check your connection and try again.';
const BUSY = 'Too many tries. Wait a few minutes and try again.';

export const signInMessages: Record<Exclude<SignInResult, 'ok'>, string> = {
  'wrong-password': 'The email or password is not right.',
  unconfirmed: 'Open the link in the email we sent you first.',
  busy: BUSY,
  offline: OFFLINE,
};

export const signUpMessages: Record<Exclude<SignUpResult, 'ok'>, string> = {
  confirm: 'Open the link in the email we sent you, then sign in.',
  exists: 'There is already an account with this email. Sign in instead.',
  'weak-password': 'Choose a password that is harder to guess.',
  'bad-email': 'This email address does not work. Check it for typing mistakes.',
  busy: BUSY,
  offline: OFFLINE,
};
