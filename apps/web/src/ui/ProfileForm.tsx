'use client';

import { checkDisplayName, checkUsername, profileMessages, type Profile } from '@oevpets/core';
import { useRouter } from 'next/navigation';
import { Button, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { account } from '@/lib/browser';

type Errors = { name?: string | null; username?: string | null; form?: string | null };

export function ProfileForm({ profile, submitLabel }: { profile?: Profile; submitLabel: string }) {
  const router = useRouter();
  const [name, setName] = useState(profile?.displayName ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = { name: checkDisplayName(name), username: checkUsername(username) };
    setErrors(found);
    if (found.name || found.username) return;
    setState('saving');
    const result = await account.saveProfile(username, name);
    if (result === 'ok') {
      setState('saved');
      router.refresh(); // The welcome page sends people on once they have a profile.
      return;
    }
    const field = result === 'bad-name' ? 'name' : result === 'offline' ? 'form' : 'username';
    setErrors({ [field]: profileMessages[result] });
    setState('idle');
  }

  const edit = (change: (text: string) => void) => (text: string) => {
    change(text);
    setState('idle');
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <TextField label="Name" autoComplete="name" autoCapitalize="words" value={name} onChangeText={edit(setName)} error={errors.name} />
      <TextField
        label="Username"
        autoComplete="username"
        value={username}
        onChangeText={edit(setUsername)}
        note="Letters, numbers, dots and underscores."
        error={errors.username}
      />
      {errors.form ? <p role="alert" className="oev-error">{errors.form}</p> : null}
      <Button type="submit" loading={state === 'saving'} label={submitLabel} />
      <p role="status" className="oev-note">{state === 'saved' ? 'Saved.' : ''}</p>
    </form>
  );
}
