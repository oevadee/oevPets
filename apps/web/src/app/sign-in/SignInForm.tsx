'use client';

import { checkEmail, checkPassword, MIN_PASSWORD, signInMessages, signUpMessages } from '@oevpets/core';
import { useRouter } from 'next/navigation';
import { Button, Segmented, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { account } from '@/lib/browser';

type Mode = 'in' | 'up';
type Errors = { email?: string | null; password?: string | null; form?: string | null };

export function SignInForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = {
      email: checkEmail(email),
      // An old password may be shorter than the rule of today.
      password: mode === 'up' ? checkPassword(password) : password ? null : 'Enter your password.',
    };
    setErrors(found);
    if (found.email || found.password) return;
    setLoading(true);
    let message: string | null = null;
    if (mode === 'in') {
      const result = await account.signIn(email, password);
      if (result !== 'ok') message = signInMessages[result];
    } else {
      const result = await account.signUp(email, password);
      if (result !== 'ok') message = signUpMessages[result];
    }
    if (message) {
      setErrors({ form: message });
      setLoading(false);
      return;
    }
    router.replace('/');
    router.refresh();
  }

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <Segmented
        label="Sign in or create an account"
        value={mode}
        onChange={(next) => {
          setMode(next);
          setErrors({});
        }}
        options={[
          { value: 'in', label: 'Sign in' },
          { value: 'up', label: 'Create account' },
        ]}
      />
      <TextField label="Email" type="email" autoComplete="email" value={email} onChangeText={setEmail} error={errors.email} />
      <TextField
        label="Password"
        type="password"
        autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
        value={password}
        onChangeText={setPassword}
        note={mode === 'up' ? `At least ${MIN_PASSWORD} characters.` : null}
        error={errors.password}
      />
      {errors.form ? <p role="alert" className="oev-error">{errors.form}</p> : null}
      <Button type="submit" large loading={loading} label={mode === 'up' ? 'Create account' : 'Sign in'} />
    </form>
  );
}
