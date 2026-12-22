import { checkDisplayName, checkUsername, profileMessages, type Profile } from '@oevpets/core';
import { Button, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { account } from '@/session/client';
import { useSession } from '@/session/SessionProvider';

import { Field } from './Field';

type Errors = { name?: string | null; username?: string | null; form?: string | null };

export function ProfileForm({ profile, submitLabel }: { profile?: Profile; submitLabel: string }) {
  const { reload } = useSession();
  const [name, setName] = useState(profile?.displayName ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');

  async function submit() {
    const found: Errors = { name: checkDisplayName(name), username: checkUsername(username) };
    setErrors(found);
    if (found.name || found.username) return;
    setState('saving');
    const result = await account.saveProfile(username, name);
    if (result === 'ok') {
      await reload(); // Someone new goes from the welcome screen to the app.
      return setState('saved');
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
    <View style={styles.form}>
      <Field label="Name" autoCapitalize="words" textContentType="name" value={name} onChangeText={edit(setName)} error={errors.name} />
      <Field
        label="Username"
        textContentType="username"
        value={username}
        onChangeText={edit(setUsername)}
        note="Letters, numbers, dots and underscores."
        error={errors.username}
      />
      {errors.form ? <Text variant="caption" color="danger" accessibilityRole="alert">{errors.form}</Text> : null}
      <Button label={state === 'saved' ? 'Saved' : submitLabel} loading={state === 'saving'} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: spacing.md } });
